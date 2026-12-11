import { Connection, PublicKey } from "@solana/web3.js";
import crypto from "node:crypto";
import { config, SOLANA_CHAIN_ID, SOLANA_USDC_MINT } from "../config.js";
import type { CheckoutSession, MerchantStore, ProductWithInventory, SolifyStoreDB, WebhookDelivery } from "../db/store.js";
import type { SolifyPaymentService } from "./solify.js";

export type SolifyWebhookEvent =
  | "checkout.session.created"
  | "checkout.session.submitted"
  | "checkout.session.settled"
  | "checkout.session.expired"
  | "product.stock_updated"
  | "product.out_of_stock";

type SessionListener = (payload: { event: SolifyWebhookEvent; session: CheckoutSession }) => void;

export function signWebhookPayload(secretKey: string, timestamp: number, rawBody: string): string {
  const sig = crypto
    .createHmac("sha256", secretKey)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return `t=${timestamp},v1=${sig}`;
}

export class WebhookAndSettlementService {
  private readonly db: SolifyStoreDB;
  private readonly solify: SolifyPaymentService;
  private readonly solanaConn: Connection;
  private readonly listeners = new Map<string, Set<SessionListener>>();
  private watcherTimer: NodeJS.Timeout | null = null;
  private sweeping = false;
  private solanaRpcCooldownUntil = 0;

  constructor(db: SolifyStoreDB, solify: SolifyPaymentService) {
    this.db = db;
    this.solify = solify;
    // disableRetryOnRateLimit prevents @solana/web3.js from spamming stdout with 500ms..4000ms 429 retries
    this.solanaConn = new Connection(config.solanaRpcUrl, {
      commitment: "confirmed",
      disableRetryOnRateLimit: true,
    });
  }

  public subscribeSession(sessionId: string, listener: SessionListener): () => void {
    let set = this.listeners.get(sessionId);
    if (!set) {
      set = new Set();
      this.listeners.set(sessionId, set);
    }
    set.add(listener);
    return () => {
      const current = this.listeners.get(sessionId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.listeners.delete(sessionId);
    };
  }

  private broadcastToClients(event: SolifyWebhookEvent, session: CheckoutSession) {
    const set = this.listeners.get(session.id);
    if (!set || set.size === 0) return;
    for (const fn of set) {
      try {
        fn({ event, session });
      } catch {
        // ignore closed client listener errors
      }
    }
  }

  public async emitSessionEvent(event: SolifyWebhookEvent, session: CheckoutSession): Promise<void> {
    this.broadcastToClients(event, session);

    if (this.db.hasWebhookEventBeenSent(session.id, event)) return;
    this.db.markWebhookEventSent(session.id, event);

    const merchant = this.db.findMerchantById(session.merchantId);
    if (!merchant?.webhookUrl) return;

    await this.deliverWebhookWithRetry(merchant, event, {
      id: `evt_${crypto.randomBytes(8).toString("hex")}`,
      event,
      createdAt: new Date().toISOString(),
      data: { session },
    }, session.id);

    // If this session is tied to a stock-tracked product, emit inventory webhooks on stock state transitions
    if (
      session.productId &&
      (event === "checkout.session.created" ||
        event === "checkout.session.settled" ||
        event === "checkout.session.expired")
    ) {
      const product = this.db.getProductWithInventory(session.productId);
      if (product && product.stock !== null) {
        await this.emitProductInventoryEvents(merchant, product, session.id);
      }
    }
  }

  public async emitProductInventoryEvents(
    merchant: MerchantStore,
    product: ProductWithInventory,
    sessionId?: string
  ): Promise<void> {
    if (!merchant.webhookUrl) return;
    await this.deliverWebhookWithRetry(
      merchant,
      "product.stock_updated",
      {
        id: `evt_${crypto.randomBytes(8).toString("hex")}`,
        event: "product.stock_updated",
        createdAt: new Date().toISOString(),
        data: { product },
      },
      sessionId
    );
    if (product.stock !== null && product.availableStock === 0) {
      await this.deliverWebhookWithRetry(
        merchant,
        "product.out_of_stock",
        {
          id: `evt_${crypto.randomBytes(8).toString("hex")}`,
          event: "product.out_of_stock",
          createdAt: new Date().toISOString(),
          data: { product },
        },
        sessionId
      );
    }
  }

  public async sendTestWebhook(merchant: MerchantStore): Promise<WebhookDelivery> {
    if (!merchant.webhookUrl) {
      throw new Error("Configure and save a Webhook URL first.");
    }
    const now = new Date();
    const mockSession: CheckoutSession = {
      id: `cs_test_${crypto.randomBytes(4).toString("hex")}`,
      merchantId: merchant.id,
      merchantName: merchant.name,
      solanaSettlementWallet: merchant.solanaSettlementWallet,
      itemName: "Webhook Test Order",
      orderId: "TEST-WEBHOOK-001",
      amountUsd: 25.0,
      amountUsdcAtomic: "25000000",
      status: "settled",
      payment: {
        payChainId: SOLANA_CHAIN_ID,
        payChainName: "Solana Mainnet",
        payTokenSymbol: "USDC",
        payTokenAddress: SOLANA_USDC_MINT,
        payAmountFormatted: "25.00",
        routeLabel: "Solana Pay QR (Direct SPL USDC)",
        routeType: "solana_direct_usdc",
        txHash: "5testSolifySignatureWebhookVerification111111111111111111111111111",
        buyerAddress: "BuyerTestWallet11111111111111111111111111111",
        submittedAt: now.toISOString(),
        settledAt: now.toISOString(),
        explorerUrl: "https://solscan.io",
      },
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
    };

    return this.deliverWebhookWithRetry(
      merchant,
      "checkout.session.settled",
      {
        id: `evt_test_${crypto.randomBytes(6).toString("hex")}`,
        event: "checkout.session.settled",
        test: true,
        createdAt: now.toISOString(),
        data: { session: mockSession },
      },
      mockSession.id,
      1 // single attempt for instant test feedback
    );
  }

  private async deliverWebhookWithRetry(
    merchant: MerchantStore,
    event: SolifyWebhookEvent,
    payload: Record<string, unknown>,
    sessionId?: string,
    maxAttempts = config.isVercel ? 1 : 3
  ): Promise<WebhookDelivery> {
    const url = merchant.webhookUrl!;
    // On Vercel cloud, localhost/127.0.0.1 webhook URLs are unreachable — fail fast instead of stalling
    if (config.isVercel && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url)) {
      return this.db.recordWebhookDelivery({
        merchantId: merchant.id,
        sessionId,
        event,
        url,
        ok: false,
        attempts: 1,
        durationMs: 0,
        error: "Skipped unreachable localhost webhook URL from Vercel",
      });
    }
    const rawBody = JSON.stringify(payload);
    const backoffMs = [0, 4_000, 12_000];
    const reqTimeoutMs = config.isVercel ? 1_800 : 8_000;
    let lastStatus: number | undefined;
    let lastError: string | undefined;
    const startedAt = Date.now();
    let attempts = 0;

    for (let i = 0; i < maxAttempts; i++) {
      if (i > 0 && backoffMs[i]) {
        await new Promise((r) => setTimeout(r, backoffMs[i]));
      }
      attempts = i + 1;
      const ts = Math.floor(Date.now() / 1000);
      const signature = signWebhookPayload(merchant.secretKey, ts, rawBody);

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), reqTimeoutMs);
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "Solify-Webhooks/1.0",
            "X-Solify-Event": event,
            "X-Solify-Signature": signature,
            "X-Solify-Delivery": String(payload.id || ""),
          },
          body: rawBody,
          signal: controller.signal,
        });
        clearTimeout(timer);
        lastStatus = res.status;

        if (res.ok) {
          return this.db.recordWebhookDelivery({
            merchantId: merchant.id,
            sessionId,
            event,
            url,
            ok: true,
            statusCode: res.status,
            attempts,
            durationMs: Date.now() - startedAt,
          });
        }
        lastError = `HTTP ${res.status}`;
      } catch (err: any) {
        lastError = err?.name === "AbortError" ? "Request timed out (8s)" : err?.message || "Network error";
      }
    }

    return this.db.recordWebhookDelivery({
      merchantId: merchant.id,
      sessionId,
      event,
      url,
      ok: false,
      statusCode: lastStatus,
      attempts,
      durationMs: Date.now() - startedAt,
      error: lastError,
    });
  }

  public startWatcher(intervalMs = 12_000) {
    if (this.watcherTimer) return;
    this.watcherTimer = setInterval(() => {
      this.runSweep().catch(() => {});
    }, intervalMs);
    // Run an initial expiry sweep shortly after startup
    setTimeout(() => {
      this.runSweep().catch(() => {});
    }, 2_000);
  }

  public stopWatcher() {
    if (this.watcherTimer) {
      clearInterval(this.watcherTimer);
      this.watcherTimer = null;
    }
  }

  public async checkSingleSession(sessionId: string): Promise<CheckoutSession | undefined> {
    const session = this.db.getSession(sessionId);
    if (!session) return undefined;

    if (session.status === "open") {
      const expMs = new Date(session.expiresAt).getTime();
      if (Number.isFinite(expMs) && Date.now() >= expMs) {
        const expired = this.db.markSessionExpired(session.id);
        if (expired) {
          await this.emitSessionEvent("checkout.session.expired", expired);
          return expired;
        }
      }
      if (session.solanaReference && Date.now() >= this.solanaRpcCooldownUntil) {
        await this.checkSolanaPayReference(session);
      }
    } else if (session.status === "submitted" && session.payment?.txHash) {
      await this.checkSubmittedTransaction(session);
    }

    return this.db.getSession(sessionId);
  }

  public async runSweep(opts?: { includeAllQr?: boolean }): Promise<{ checked: number; expired: number; settled: number }> {
    if (this.sweeping) return { checked: 0, expired: 0, settled: 0 };
    this.sweeping = true;
    let checked = 0;
    let expiredCount = 0;
    let settledCount = 0;
    try {
      const active = this.db.listActiveSessions();
      const now = Date.now();

      for (const session of active) {
        checked += 1;
        // 1. Check 15-minute expiry on open sessions
        if (session.status === "open") {
          const expMs = new Date(session.expiresAt).getTime();
          if (Number.isFinite(expMs) && now >= expMs) {
            const expired = this.db.markSessionExpired(session.id);
            if (expired) {
              expiredCount += 1;
              await this.emitSessionEvent("checkout.session.expired", expired);
            }
            continue;
          }

          // 2. Watch Solana Pay QR reference on-chain when a buyer has this session open
          //    or when triggered explicitly by cron sweep
          if (
            session.solanaReference &&
            (opts?.includeAllQr || this.listeners.has(session.id)) &&
            Date.now() >= this.solanaRpcCooldownUntil
          ) {
            await this.checkSolanaPayReference(session);
            if (this.db.getSession(session.id)?.status === "settled") {
              settledCount += 1;
            }
            await new Promise((r) => setTimeout(r, 350));
          }
        } else if (session.status === "submitted" && session.payment?.txHash) {
          // 3. Poll submitted browser/cross-chain txs until confirmed/settled
          await this.checkSubmittedTransaction(session);
          if (this.db.getSession(session.id)?.status === "settled") {
            settledCount += 1;
          }
        }
      }
      return { checked, expired: expiredCount, settled: settledCount };
    } finally {
      this.sweeping = false;
    }
  }

  private async checkSubmittedTransaction(session: CheckoutSession) {
    if (!session.payment?.txHash) return;
    const { payChainId, txHash } = session.payment;

    // 1. Same-chain Solana tx: verify directly via Solana RPC / ZipZap SDK
    if (payChainId === SOLANA_CHAIN_ID) {
      try {
        const txSt: any = await this.solify.zipzap.getTxStatus({ chainId: SOLANA_CHAIN_ID, txHash });
        if (txSt?.found && (txSt.status === "success" || txSt.status === "confirmed" || txSt.status === "finalized")) {
          const settled = this.db.markSessionSettled(session.id, {
            settlementTxHash: txHash,
            explorerUrl: txSt.explorerUrl || `https://solscan.io/tx/${txHash}`,
          });
          if (settled) await this.emitSessionEvent("checkout.session.settled", settled);
        }
      } catch {
        // retry on next sweep
      }
      return;
    }

    // 2. Cross-Chain Universal Tracker across ALL 50+ EVM chains -> Solana USDC:
    //    (a) LI.FI Status API (works for all 50+ chains, returns destination Solana tx)
    const lifiDone = await this.checkLifiBridgeStatus(payChainId, txHash);
    if (lifiDone) {
      const settled = this.db.markSessionSettled(session.id, {
        settlementTxHash: lifiDone.destTxHash || txHash,
        explorerUrl: lifiDone.explorerUrl,
      });
      if (settled) await this.emitSessionEvent("checkout.session.settled", settled);
      return;
    }

    //    (b) Relay Universal Intent Status API (all Relay-supported mainnets)
    const relayDone = await this.checkRelayBridgeStatus(txHash);
    if (relayDone) {
      const settled = this.db.markSessionSettled(session.id, {
        settlementTxHash: relayDone.destTxHash || txHash,
        explorerUrl: relayDone.explorerUrl,
      });
      if (settled) await this.emitSessionEvent("checkout.session.settled", settled);
      return;
    }

    //    (c) deBridge DLN Universal Order Status API
    const dlnDone = await this.checkDlnBridgeStatus(txHash);
    if (dlnDone) {
      const settled = this.db.markSessionSettled(session.id, {
        settlementTxHash: dlnDone.destTxHash || txHash,
        explorerUrl: dlnDone.explorerUrl,
      });
      if (settled) await this.emitSessionEvent("checkout.session.settled", settled);
      return;
    }

    //    (d) Universal Solana Merchant USDC ATA Fallback (covers multi-hop & any custom bridge)
    const solArrival = await this.checkMerchantSolanaUsdcArrival(session);
    if (solArrival) {
      const settled = this.db.markSessionSettled(session.id, {
        settlementTxHash: solArrival.destTxHash,
        explorerUrl: solArrival.explorerUrl,
      });
      if (settled) await this.emitSessionEvent("checkout.session.settled", settled);
    }
  }

  private async checkLifiBridgeStatus(
    fromChainId: number,
    txHash: string
  ): Promise<{ destTxHash?: string; explorerUrl: string } | null> {
    try {
      const headers: Record<string, string> = {};
      if (config.lifiApiKey) headers["x-lifi-api-key"] = config.lifiApiKey;
      const url = `https://li.quest/v1/status?txHash=${encodeURIComponent(txHash)}&fromChain=${fromChainId}&toChain=1151111081099710`;
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(6_000) });
      if (!res.ok) return null;
      const data: any = await res.json();
      if (data?.status === "DONE") {
        const destTxHash = data?.receiving?.txHash || undefined;
        const explorerUrl = destTxHash
          ? `https://solscan.io/tx/${destTxHash}`
          : data?.lifiExplorerLink || `https://scan.li.fi/tx/${txHash}`;
        return { destTxHash, explorerUrl };
      }
    } catch {
      // not a LI.FI tx or transient error
    }
    return null;
  }

  private async checkRelayBridgeStatus(
    txHash: string
  ): Promise<{ destTxHash?: string; explorerUrl: string } | null> {
    try {
      const url = `https://api.relay.link/intents/status/v2?requestId=${encodeURIComponent(txHash)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6_000) });
      if (!res.ok) return null;
      const data: any = await res.json();
      if (data?.status === "success") {
        const destTxHash = data?.txHashes?.[0] || data?.outTxHashes?.[0] || undefined;
        const explorerUrl = destTxHash
          ? `https://solscan.io/tx/${destTxHash}`
          : `https://relay.link/transactions?search=${txHash}`;
        return { destTxHash, explorerUrl };
      }
    } catch {
      // not a Relay tx or transient error
    }
    return null;
  }

  private async checkDlnBridgeStatus(
    txHash: string
  ): Promise<{ destTxHash?: string; explorerUrl: string } | null> {
    try {
      const idsRes = await fetch(
        `https://stats-api.dln.trade/api/Transaction/${encodeURIComponent(txHash)}/orderIds`,
        { signal: AbortSignal.timeout(6_000) }
      );
      if (!idsRes.ok) return null;
      const idsData: any = await idsRes.json();
      const orderId = idsData?.orderIds?.[0]?.stringValue;
      if (!orderId) return null;

      const ordRes = await fetch(
        `https://stats-api.dln.trade/api/Orders/${encodeURIComponent(orderId)}`,
        { signal: AbortSignal.timeout(6_000) }
      );
      if (!ordRes.ok) return null;
      const ord: any = await ordRes.json();
      if (ord?.state === "Fulfilled" || ord?.state === "ClaimedUnlock") {
        const destTxHash = ord?.fulfilledDstEventMetadata?.transactionHash?.stringValue || undefined;
        const explorerUrl = destTxHash
          ? `https://solscan.io/tx/${destTxHash}`
          : `https://app.debridge.finance/order?orderId=${orderId}`;
        return { destTxHash, explorerUrl };
      }
    } catch {
      // not a deBridge DLN tx or transient error
    }
    return null;
  }

  private async checkMerchantSolanaUsdcArrival(
    session: CheckoutSession
  ): Promise<{ destTxHash: string; explorerUrl: string } | null> {
    if (Date.now() < this.solanaRpcCooldownUntil) return null;
    try {
      const owner = new PublicKey(session.solanaSettlementWallet);
      const mint = new PublicKey(SOLANA_USDC_MINT);
      const tokenAccounts = await this.solanaConn.getTokenAccountsByOwner(owner, { mint });
      const ata = tokenAccounts.value[0]?.pubkey;
      if (!ata) return null;

      const submittedAtSec = session.payment?.submittedAt
        ? Math.floor(new Date(session.payment.submittedAt).getTime() / 1000) - 10
        : Math.floor(new Date(session.createdAt).getTime() / 1000);
      const requiredAtomic = BigInt(session.amountUsdcAtomic || "0");

      const sigs = await this.solanaConn.getSignaturesForAddress(ata, { limit: 5 }, "confirmed");
      for (const s of sigs) {
        if (s.err) continue;
        if (s.blockTime && s.blockTime < submittedAtSec) break;
        if (this.db.isSettlementTxClaimed(s.signature)) continue;

        const tx = await this.solanaConn.getParsedTransaction(s.signature, {
          maxSupportedTransactionVersion: 0,
          commitment: "confirmed",
        });
        if (!tx || tx.meta?.err) continue;

        const preBalances = tx.meta?.preTokenBalances || [];
        const postBalances = tx.meta?.postTokenBalances || [];
        for (const post of postBalances) {
          if (post.mint === SOLANA_USDC_MINT && post.owner === session.solanaSettlementWallet) {
            const pre = preBalances.find((p) => p.accountIndex === post.accountIndex);
            const preAmt = BigInt(pre?.uiTokenAmount?.amount || "0");
            const postAmt = BigInt(post.uiTokenAmount?.amount || "0");
            const delta = postAmt - preAmt;
            // Match within 3% tolerance for bridge/slippage variance
            if (delta > 0n && delta * 100n >= requiredAtomic * 97n) {
              return {
                destTxHash: s.signature,
                explorerUrl: `https://solscan.io/tx/${s.signature}`,
              };
            }
          }
        }
      }
    } catch (err: any) {
      if (String(err?.message || "").includes("429")) {
        this.solanaRpcCooldownUntil = Date.now() + 60_000;
      }
    }
    return null;
  }

  private async checkSolanaPayReference(session: CheckoutSession) {
    if (!session.solanaReference || Date.now() < this.solanaRpcCooldownUntil) return;
    try {
      const refKey = new PublicKey(session.solanaReference);
      const sigs = await this.solanaConn.getSignaturesForAddress(refKey, { limit: 3 }, "confirmed");
      const okSig = sigs.find((s) => !s.err);
      if (!okSig) return;

      // Verify transaction actually credited the merchant's Solana wallet
      const tx = await this.solanaConn.getParsedTransaction(okSig.signature, {
        maxSupportedTransactionVersion: 0,
        commitment: "confirmed",
      });
      if (!tx || tx.meta?.err) return;

      const merchantWallet = session.solanaSettlementWallet;
      const requiredAtomic = BigInt(session.amountUsdcAtomic || "0");
      let matchedUsdc = false;

      const preBalances = tx.meta?.preTokenBalances || [];
      const postBalances = tx.meta?.postTokenBalances || [];
      for (const post of postBalances) {
        if (post.mint === SOLANA_USDC_MINT && post.owner === merchantWallet) {
          const pre = preBalances.find((p) => p.accountIndex === post.accountIndex);
          const preAmt = BigInt(pre?.uiTokenAmount?.amount || "0");
          const postAmt = BigInt(post.uiTokenAmount?.amount || "0");
          const delta = postAmt - preAmt;
          // Allow 1% tolerance for minor rounding
          if (delta > 0n && delta * 100n >= requiredAtomic * 99n) {
            matchedUsdc = true;
            break;
          }
        }
      }

      // Also accept native SOL transfer to merchant wallet if reference matched
      let matchedSol = false;
      if (!matchedUsdc && tx.transaction.message.accountKeys) {
        const idx = tx.transaction.message.accountKeys.findIndex(
          (k) => k.pubkey.toBase58() === merchantWallet
        );
        if (idx >= 0 && tx.meta?.preBalances && tx.meta?.postBalances) {
          const deltaLamports = tx.meta.postBalances[idx] - tx.meta.preBalances[idx];
          if (deltaLamports > 0) matchedSol = true;
        }
      }

      if (!matchedUsdc && !matchedSol) return;

      const payer = tx.transaction.message.accountKeys[0]?.pubkey?.toBase58() || "solana-qr-payer";
      const settled = this.db.markSessionSettled(session.id, {
        payChainId: SOLANA_CHAIN_ID,
        payChainName: "Solana Mainnet",
        payTokenSymbol: matchedUsdc ? "USDC" : "SOL",
        payTokenAddress: matchedUsdc ? SOLANA_USDC_MINT : "So11111111111111111111111111111111111111112",
        payAmountFormatted: session.amountUsd.toFixed(2),
        routeLabel: matchedUsdc ? "Solana Pay QR (Direct SPL USDC)" : "Solana Pay QR (Direct SOL)",
        routeType: "solana_direct_usdc",
        txHash: okSig.signature,
        buyerAddress: payer,
        explorerUrl: `https://solscan.io/tx/${okSig.signature}`,
      });

      if (settled) {
        await this.emitSessionEvent("checkout.session.settled", settled);
      }
    } catch (err: any) {
      // Back off 60s if public Solana RPC rate-limits us
      if (String(err?.message || "").includes("429")) {
        this.solanaRpcCooldownUntil = Date.now() + 60_000;
      }
    }
  }
}
