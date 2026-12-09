import { Connection, PublicKey } from "@solana/web3.js";
import crypto from "node:crypto";
import { config, SOLANA_CHAIN_ID, SOLANA_USDC_MINT } from "../config.js";
import type { CheckoutSession, MerchantStore, SolifyStoreDB, WebhookDelivery } from "../db/store.js";
import type { SolifyPaymentService } from "./solify.js";

export type SolifyWebhookEvent =
  | "checkout.session.created"
  | "checkout.session.submitted"
  | "checkout.session.settled"
  | "checkout.session.expired";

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

  constructor(db: SolifyStoreDB, solify: SolifyPaymentService) {
    this.db = db;
    this.solify = solify;
    this.solanaConn = new Connection(config.solanaRpcUrl, "confirmed");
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
    maxAttempts = 3
  ): Promise<WebhookDelivery> {
    const url = merchant.webhookUrl!;
    const rawBody = JSON.stringify(payload);
    const backoffMs = [0, 4_000, 12_000];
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
        const timer = setTimeout(() => controller.abort(), 8_000);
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

  private async runSweep() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const active = this.db.listActiveSessions();
      const now = Date.now();

      for (const session of active) {
        // 1. Check 15-minute expiry on open sessions
        if (session.status === "open") {
          const expMs = new Date(session.expiresAt).getTime();
          if (Number.isFinite(expMs) && now >= expMs) {
            const expired = this.db.markSessionExpired(session.id);
            if (expired) {
              await this.emitSessionEvent("checkout.session.expired", expired);
            }
            continue;
          }

          // 2. Watch Solana Pay QR reference on-chain (for open sessions created in last 15m)
          if (session.solanaReference) {
            await this.checkSolanaPayReference(session);
          }
        } else if (session.status === "submitted" && session.payment?.txHash) {
          // 3. Poll submitted browser/cross-chain txs until confirmed/settled
          await this.checkSubmittedTransaction(session);
        }
      }
    } finally {
      this.sweeping = false;
    }
  }

  private async checkSubmittedTransaction(session: CheckoutSession) {
    if (!session.payment?.txHash) return;
    try {
      const txSt: any = await this.solify.zipzap.getTxStatus({
        chainId: session.payment.payChainId,
        txHash: session.payment.txHash,
      });
      if (txSt?.found && (txSt.status === "success" || txSt.status === "confirmed" || txSt.status === "finalized")) {
        const settled = this.db.markSessionSettled(session.id, {
          explorerUrl: txSt.explorerUrl || session.payment.explorerUrl,
        });
        if (settled) {
          await this.emitSessionEvent("checkout.session.settled", settled);
        }
      }
    } catch {
      // ignore transient RPC errors and retry on next sweep
    }
  }

  private async checkSolanaPayReference(session: CheckoutSession) {
    if (!session.solanaReference) return;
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
    } catch {
      // ignore transient Solana RPC rate limits and retry on next sweep
    }
  }
}
