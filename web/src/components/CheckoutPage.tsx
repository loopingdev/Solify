import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Clock, Copy, ExternalLink, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomScrollArea } from "@/components/ui/custom-scrollbar";
import { SegmentedControl } from "@/components/ui/free-studio";
import { Input } from "@/components/ui/inputs";
import { Dialog, useToast } from "@/components/ui/overlays";
import { Badge, Progress, Spinner } from "@/components/ui/primitives";
import { playJudeSound } from "@/components/ui/jude-sounds";
import {
  cachedFetchJson,
  fmtUsd,
  shortAddr,
  type BridgeToken,
  type ChainInfo,
  type CheckoutSession,
  type QuoteResult,
  type TrendingToken,
} from "@/lib/api";
import { base64ToBytes, discoverEvmWallets, discoverSolanaWallets } from "@/lib/wallets";

interface CheckoutPageProps {
  sessionId?: string;
  linkId?: string;
  isEmbed: boolean;
  defaultChainId: number;
  soundEnabled: boolean;
}

const LT_PAGE_SIZE = 5;
const QUOTE_LOCK_SEC = 60;

export function CheckoutPage({
  sessionId,
  linkId,
  isEmbed,
  defaultChainId,
  soundEnabled,
}: CheckoutPageProps) {
  const { toast } = useToast();
  const rootRef = useRef<HTMLDivElement>(null);

  const [bootReady, setBootReady] = useState(false);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [chains, setChains] = useState<ChainInfo[]>([]);
  const [selectedChainId, setSelectedChainId] = useState<number>(defaultChainId || 1);
  const [chainMenuOpen, setChainMenuOpen] = useState(false);
  const [chainSearch, setChainSearch] = useState("");

  const [presetTokens, setPresetTokens] = useState<BridgeToken[]>([]);
  const [trendingTokens, setTrendingTokens] = useState<TrendingToken[]>([]);
  const [tableTokens, setTableTokens] = useState<TrendingToken[]>([]);
  const [tableTitle, setTableTitle] = useState("Trending");
  const [ltPage, setLtPage] = useState(1);
  const [tokenSearch, setTokenSearch] = useState("");
  const [selectedTokenAddr, setSelectedTokenAddr] = useState<string | null>(null);

  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [sessionSecondsLeft, setSessionSecondsLeft] = useState<number | null>(null);

  // Payment Invoice Modal
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<"wallet" | "qr">("wallet");
  const [lockSeconds, setLockSeconds] = useState(QUOTE_LOCK_SEC);
  const [paying, setPaying] = useState(false);
  const [payStatus, setPayStatus] = useState<{ msg: string; type: "info" | "ok" | "err" } | null>(null);

  const activeChain = useMemo(
    () => chains.find((c) => c.chainId === selectedChainId) || null,
    [chains, selectedChainId]
  );

  const reportEmbedHeight = useCallback(() => {
    if (!isEmbed || window.parent === window) return;
    const h = rootRef.current ? Math.ceil(rootRef.current.getBoundingClientRect().height + 32) : document.body.scrollHeight;
    window.parent.postMessage({ type: "solify:resize", height: h }, "*");
  }, [isEmbed]);

  const fetchQuote = useCallback(
    async (sess: CheckoutSession, cid: number, tokenAddr: string) => {
      if (!sess || sess.status !== "open" || !tokenAddr) return;
      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(sess.id)}/quote`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payChainId: cid, payToken: tokenAddr }),
        });
        const data = await res.json();
        if (!res.ok || !data.quote) {
          throw new Error(data.error || "Unable to find a route for this token");
        }
        setQuote(data.quote);
      } catch (err: any) {
        setQuote(null);
        setQuoteError(err?.message || "Route unavailable");
      } finally {
        setQuoteLoading(false);
      }
    },
    []
  );

  const loadChainData = useCallback(async (cid: number) => {
    setTokenSearch("");
    setTableTitle("Trending");
    setLtPage(1);
    const [tokData, cgData] = await Promise.all([
      cachedFetchJson<{ tokens: BridgeToken[] }>(`/api/v1/tokens/${cid}`, 5 * 60 * 1000),
      cachedFetchJson<{ tokens: TrendingToken[] }>(`/api/v1/coingecko/trending/${cid}`, 60 * 1000),
    ]);
    const presets = tokData.tokens || [];
    const trending = cgData.tokens || [];
    setPresetTokens(presets);
    setTrendingTokens(trending);
    setTableTokens(trending);
    const firstAddr = presets[0]?.address || trending[0]?.address || null;
    setSelectedTokenAddr(firstAddr);
    return firstAddr;
  }, []);

  // Parallel Boot
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sessionPromise = (async (): Promise<CheckoutSession | null> => {
          if (sessionId) {
            const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
            const data = await res.json();
            return res.ok ? data.session : null;
          }
          if (linkId) {
            const res = await fetch(`/api/v1/payment-links/${encodeURIComponent(linkId)}`);
            const data = await res.json();
            return res.ok ? data.session : null;
          }
          return null;
        })();

        const [loadedSession, chainsData, firstTokenAddr] = await Promise.all([
          sessionPromise,
          cachedFetchJson<{ chains: ChainInfo[] }>("/api/v1/chains", 10 * 60 * 1000),
          loadChainData(selectedChainId),
        ]);
        if (!alive) return;

        setChains(chainsData.chains || []);
        setSession(loadedSession);
        if (loadedSession && loadedSession.status === "open" && firstTokenAddr) {
          await fetchQuote(loadedSession, selectedChainId, firstTokenAddr);
        }
      } finally {
        if (!alive) return;
        setBootReady(true);
        requestAnimationFrame(() => {
          reportEmbedHeight();
          if (isEmbed && window.parent !== window) {
            window.parent.postMessage({ type: "solify:ready" }, "*");
          }
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, [sessionId, linkId]);

  // ResizeObserver for embed modal
  useEffect(() => {
    if (!isEmbed || !bootReady || !rootRef.current || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => reportEmbedHeight());
    ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, [isEmbed, bootReady, reportEmbedHeight]);

  // 15-minute session expiry timer
  useEffect(() => {
    if (!session || session.status !== "open") return;
    const expMs = new Date(session.expiresAt).getTime();
    const tick = () => {
      const left = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
      setSessionSecondsLeft(left);
      if (left <= 0) {
        setSession((prev) => (prev ? { ...prev, status: "expired" } : prev));
        if (isEmbed && window.parent !== window) {
          window.parent.postMessage({ type: "solify:session_expired", sessionId: session.id }, "*");
        }
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session?.id, session?.status, session?.expiresAt, isEmbed]);

  // Live SSE + 6s serverless-safe polling for settlement/expiry
  useEffect(() => {
    if (!session || session.status === "settled" || session.status === "expired") return;
    let es: EventSource | null = null;
    const applyUpdate = (next: CheckoutSession) => {
      if (next.status === "settled" || next.status === "expired") {
        setSession(next);
        if (next.status === "settled") {
          setPayOpen(false);
          if (soundEnabled) playJudeSound("success-chime");
          if (isEmbed && window.parent !== window) {
            window.parent.postMessage(
              {
                type: "solify:payment_settled",
                sessionId: next.id,
                txHash: next.payment?.txHash,
                amountUsd: next.amountUsd,
              },
              "*"
            );
          }
        }
      }
    };
    if (typeof EventSource !== "undefined") {
      es = new EventSource(`/api/v1/checkout/sessions/${encodeURIComponent(session.id)}/events`);
      es.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg?.session) applyUpdate(msg.session);
        } catch {}
      };
    }
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(session.id)}?check=1`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.session) applyUpdate(data.session);
      } catch {}
    }, 6000);
    return () => {
      es?.close();
      clearInterval(poll);
    };
  }, [session?.id, session?.status, isEmbed, soundEnabled]);

  // Payment invoice 60s rate-lock countdown
  useEffect(() => {
    if (!payOpen) return;
    setLockSeconds(QUOTE_LOCK_SEC);
    const id = setInterval(() => {
      setLockSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [payOpen]);

  const handleSelectChain = async (cid: number) => {
    if (soundEnabled) playJudeSound("click-crisp");
    setChainMenuOpen(false);
    setChainSearch("");
    setSelectedChainId(cid);
    const firstAddr = await loadChainData(cid);
    if (session && firstAddr) {
      await fetchQuote(session, cid, firstAddr);
    }
  };

  const handleSelectToken = async (addr: string) => {
    if (soundEnabled) playJudeSound("click-crisp");
    setSelectedTokenAddr(addr);
    if (session) await fetchQuote(session, selectedChainId, addr);
  };

  const handleSearchToken = async () => {
    const q = tokenSearch.trim();
    if (!q) {
      setTableTitle("Trending");
      setTableTokens(trendingTokens);
      setLtPage(1);
      return;
    }
    setTableTitle(`Search: "${q.slice(0, 18)}"`);
    const res = await fetch(`/api/v1/coingecko/search/${selectedChainId}?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    const hits: TrendingToken[] = data.tokens || [];
    setTableTokens(hits);
    setLtPage(1);
    if (hits.length === 1 && session) {
      setSelectedTokenAddr(hits[0].address);
      await fetchQuote(session, selectedChainId, hits[0].address);
    }
  };

  const qrPayload = useMemo(() => {
    if (!quote || !session) return "";
    if (quote.payChain.vm === "solana") {
      const ref = session.solanaReference ? `&reference=${encodeURIComponent(session.solanaReference)}` : "";
      const spl =
        quote.payToken.symbol === "USDC"
          ? `&spl-token=${encodeURIComponent(quote.settlement.tokenMint)}`
          : "";
      return `solana:${quote.settlement.merchantWallet}?amount=${quote.estimatedPayAmountFormatted}${spl}${ref}&label=${encodeURIComponent(session.merchantName)}`;
    }
    const target =
      quote.execution.preSwap?.transaction?.to ||
      quote.execution.evmTransaction?.to ||
      quote.execution.hops?.[0]?.transactionRequest?.to ||
      "";
    return target
      ? `ethereum:${target}@${quote.payChain.chainId}`
      : `${window.location.origin}/checkout/${session.id}`;
  }, [quote, session]);

  const executeWalletPayment = async () => {
    if (!quote || !session) return;
    setPaying(true);
    setPayStatus({ msg: "Waiting for wallet approval...", type: "info" });
    try {
      let txHash = "";
      let buyerAddress = "";

      if (quote.payChain.vm === "solana") {
        const wallets = discoverSolanaWallets();
        if (!wallets.length) throw new Error("No Solana wallet detected. Use Scan QR Code tab.");
        const picked = wallets[0];
        let provider = picked.provider;
        if (picked.kind === "standard") {
          const res = await picked.standardWallet.features["standard:connect"].connect();
          const acc = res?.accounts?.[0];
          buyerAddress = acc?.address || "";
          if (!quote.execution.solanaSerializedTx) throw new Error("Missing serialized Solana tx");
          const txBytes = base64ToBytes(quote.execution.solanaSerializedTx);
          const signSend = picked.standardWallet.features["solana:signAndSendTransaction"];
          if (!signSend) throw new Error(`${picked.name} does not support signAndSendTransaction`);
          const out = await signSend.signAndSendTransaction({ account: acc, transaction: txBytes, chain: "solana:mainnet" });
          const sig = Array.isArray(out) ? out[0]?.signature : out?.signature;
          txHash = typeof sig === "string" ? sig : btoa(String.fromCharCode(...new Uint8Array(sig)));
        } else {
          const resp = await provider.connect();
          buyerAddress = resp?.publicKey?.toString?.() || provider.publicKey?.toString?.() || "";
          if (!quote.execution.solanaSerializedTx) throw new Error("Missing serialized Solana tx");
          const txBytes = base64ToBytes(quote.execution.solanaSerializedTx);
          const sent = await provider.signAndSendTransaction({ serialize: () => txBytes });
          txHash = sent?.signature || String(sent);
        }
      } else {
        const evmWallets = discoverEvmWallets();
        const eth = evmWallets[0]?.provider || (window as any).ethereum;
        if (!eth) throw new Error("No EVM wallet detected. Use Scan QR Code tab.");
        const accounts: string[] = await eth.request({ method: "eth_requestAccounts" });
        buyerAddress = accounts[0];
        const targetHex = `0x${quote.payChain.chainId.toString(16)}`;
        await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: targetHex }] }).catch(() => {});

        const txList: Array<{ to: string; data: string; value?: string }> = [];
        if (quote.execution.approvalRequired && quote.execution.approvalTx) txList.push(quote.execution.approvalTx);
        if (quote.execution.preSwap?.transaction) txList.push(quote.execution.preSwap.transaction);
        if (quote.execution.evmTransaction) txList.push(quote.execution.evmTransaction);
        if (quote.execution.hops?.length) {
          for (const h of quote.execution.hops) {
            if (h.transactionRequest) txList.push(h.transactionRequest);
          }
        }
        for (const tx of txList) {
          txHash = await eth.request({
            method: "eth_sendTransaction",
            params: [{ from: buyerAddress, to: tx.to, data: tx.data, value: tx.value || "0x0" }],
          });
        }
      }

      setPayStatus({ msg: "Transaction submitted! Confirming settlement...", type: "info" });
      const confirmRes = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(session.id)}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payChainId: quote.payChain.chainId,
          payChainName: quote.payChain.name,
          payTokenSymbol: quote.payToken.symbol,
          payTokenAddress: quote.payToken.address,
          payAmountFormatted: quote.estimatedPayAmountFormatted,
          routeLabel: quote.routeLabel,
          routeType: quote.routeType,
          txHash,
          buyerAddress,
        }),
      });
      const confirmData = await confirmRes.json();
      if (confirmData.session) setSession(confirmData.session);
      if (soundEnabled) playJudeSound("success-chime");
      setPayStatus({ msg: "Payment submitted! Tracking settlement into Solana USDC.", type: "ok" });
      if (isEmbed && window.parent !== window) {
        window.parent.postMessage({ type: "solify:payment_submitted", sessionId: session.id, txHash }, "*");
      }
    } catch (err: any) {
      if (soundEnabled) playJudeSound("error-buzz");
      setPayStatus({ msg: err?.message || "Payment cancelled or failed", type: "err" });
    } finally {
      setPaying(false);
    }
  };

  if (!bootReady) {
    return (
      <div className="flex min-h-[380px] flex-col items-center justify-center gap-3 text-sm text-[var(--jude-fg-secondary)]">
        <Spinner size="lg" />
        <span>Loading Solify Checkout...</span>
      </div>
    );
  }

  if (!session) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <h2 className="text-lg font-bold text-[var(--jude-fg)]">Checkout Session Not Found</h2>
        <p className="mt-2 text-xs text-[var(--jude-fg-secondary)]">
          This payment link may be invalid or no longer active.
        </p>
      </Card>
    );
  }

  const filteredChains = chainSearch.trim()
    ? chains.filter(
        (c) =>
          c.name.toLowerCase().includes(chainSearch.toLowerCase()) ||
          c.nativeSymbol.toLowerCase().includes(chainSearch.toLowerCase()) ||
          String(c.chainId).includes(chainSearch)
      )
    : chains;

  const totalLtPages = Math.max(1, Math.ceil(tableTokens.length / LT_PAGE_SIZE));
  const pagedLtTokens = tableTokens.slice((ltPage - 1) * LT_PAGE_SIZE, ltPage * LT_PAGE_SIZE);

  const countdownLabel =
    session.status === "settled"
      ? "Paid"
      : session.status === "expired"
        ? "Expired"
        : sessionSecondsLeft != null
          ? `${String(Math.floor(sessionSecondsLeft / 60)).padStart(2, "0")}:${String(sessionSecondsLeft % 60).padStart(2, "0")}`
          : "15:00";

  return (
    <div ref={rootRef} className={isEmbed ? "space-y-4" : "mx-auto max-w-5xl space-y-4 pb-8"}>
      {/* Status Banners */}
      {session.status === "settled" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--jude-primary)]/40 bg-[var(--jude-primary-soft)] px-4 py-3 text-xs text-[var(--jude-fg)]">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-[var(--jude-primary)]" />
            <span>
              <strong>Payment Received &amp; Settled</strong> — ${session.amountUsd.toFixed(2)} USDC confirmed in
              merchant's Solana wallet.
            </span>
          </div>
          {session.payment?.explorerUrl && (
            <Button size="sm" variant="outline" onClick={() => window.open(session.payment!.explorerUrl, "_blank")}>
              View Transaction <ExternalLink className="ml-1 h-3 w-3" />
            </Button>
          )}
        </div>
      )}

      {session.status === "expired" && (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--jude-danger)]/40 bg-[var(--jude-danger-soft)] px-4 py-3 text-xs text-[var(--jude-danger)]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            <strong>Payment Link Expired</strong> — This 15-minute checkout session expired and can no longer accept
            payments.
          </span>
        </div>
      )}

      {/* Main 2-Column Checkout Shell */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Order Summary & Route Breakdown */}
        <div className="lg:col-span-5">
          <BorderBeam radius="2xl" duration={12} color="var(--jude-primary)">
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--jude-fg-secondary)]">{session.merchantName}</span>
                <Badge variant={session.status === "expired" ? "danger" : "success"} size="sm">
                  <Clock className="mr-1 h-3 w-3" /> {countdownLabel}
                </Badge>
              </div>

              <div>
                <div className="text-sm font-medium text-[var(--jude-fg-secondary)]">{session.itemName}</div>
                <div className="mt-1 text-3xl font-extrabold tracking-tight text-[var(--jude-fg)]">
                  ${session.amountUsd.toFixed(2)}{" "}
                  <span className="text-sm font-semibold text-[var(--jude-primary)]">USDC</span>
                </div>
              </div>

              <div className="space-y-2 border-y border-[var(--jude-border)] py-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--jude-fg-muted)]">Settlement Wallet</span>
                  <span className="font-mono text-[var(--jude-fg)]">{shortAddr(session.solanaSettlementWallet)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--jude-fg-muted)]">Session ID</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[var(--jude-fg)]">{session.id}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(window.location.href);
                        if (soundEnabled) playJudeSound("copy-snap");
                        toast({ title: "15m checkout link copied", tone: "success" });
                      }}
                      className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
                      title="Copy 15m link"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Route Steps */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
                  Live Settlement Route
                </div>
                {quoteLoading ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-[var(--jude-fg-secondary)]">
                    <Spinner size="sm" /> Finding best cross-chain route via ZipZap SDK...
                  </div>
                ) : quoteError ? (
                  <div className="rounded-lg border border-[var(--jude-danger)]/30 bg-[var(--jude-danger-soft)] p-2.5 text-xs text-[var(--jude-danger)]">
                    {quoteError}
                  </div>
                ) : quote ? (
                  <div className="space-y-2">
                    {quote.steps.map((st) => (
                      <div
                        key={st.stepNumber}
                        className="rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-[var(--jude-fg)]">
                          <span>
                            {st.stepNumber}. {st.title}
                          </span>
                          <Badge variant="default" size="sm">
                            {st.protocol}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--jude-fg-secondary)]">{st.detail}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </Card>
          </BorderBeam>
        </div>

        {/* Right: Network & Token Selection */}
        <Card className="space-y-4 p-5 lg:col-span-7">
          {/* 1. Network Dropdown */}
          <div className="relative">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
                1. Pay From Network
              </label>
              <Badge variant="default" size="sm">
                {chains.length || 50}+ Mainnets
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => setChainMenuOpen((o) => !o)}
              className="flex h-11 w-full items-center justify-between rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)] px-3.5 text-sm font-medium text-[var(--jude-fg)] hover:border-[var(--jude-border-strong)]"
            >
              <span className="flex items-center gap-2">
                {activeChain?.logoUri && (
                  <img src={activeChain.logoUri} alt="" className="h-5 w-5 rounded-full" />
                )}
                <span>{activeChain?.name || `Chain ${selectedChainId}`}</span>
                {activeChain && (
                  <span className="font-mono text-xs text-[var(--jude-fg-muted)]">
                    {activeChain.nativeSymbol} · {activeChain.chainId}
                  </span>
                )}
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--jude-fg-muted)]" />
            </button>

            {chainMenuOpen && (
              <div className="absolute left-0 right-0 top-[74px] z-30 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-2 shadow-xl">
                <Input
                  value={chainSearch}
                  onChange={(e) => setChainSearch(e.target.value)}
                  placeholder="Search 50+ mainnets (Base, Solana, Kaia, Arbitrum...)"
                  className="mb-2"
                />
                <CustomScrollArea maxHeight={220}>
                  <div className="space-y-1">
                    {filteredChains.map((c) => (
                      <button
                        key={c.chainId}
                        type="button"
                        onClick={() => handleSelectChain(c.chainId)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          c.chainId === selectedChainId
                            ? "bg-[var(--jude-primary-soft)] font-semibold text-[var(--jude-primary)]"
                            : "text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {c.logoUri && <img src={c.logoUri} alt="" className="h-4 w-4 rounded-full" />}
                          <span>{c.name}</span>
                        </span>
                        <span className="font-mono text-[11px] text-[var(--jude-fg-muted)]">
                          {c.nativeSymbol} · {c.chainId}
                        </span>
                      </button>
                    ))}
                  </div>
                </CustomScrollArea>
              </div>
            )}
          </div>

          {/* 2. Token Search & Quick Pills */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
              2. Select Token or Paste Contract Address
            </label>
            <div className="flex gap-2">
              <Input
                value={tokenSearch}
                onChange={(e) => setTokenSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearchToken()}
                placeholder="Search symbol, name, or paste 0x... / Solana mint"
              />
              <Button variant="outline" onClick={handleSearchToken}>
                <Search className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {presetTokens.slice(0, 6).map((t) => {
                const active = selectedTokenAddr?.toLowerCase() === t.address.toLowerCase();
                return (
                  <Button
                    key={t.address}
                    size="sm"
                    variant={active ? "primary" : "outline"}
                    onClick={() => handleSelectToken(t.address)}
                  >
                    {t.logoURI && <img src={t.logoURI} alt="" className="mr-1.5 h-3.5 w-3.5 rounded-full" />}
                    {t.symbol}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* 3. CoinGecko Trending Table (5 per page) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
                {tableTitle}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--jude-fg-muted)]">
                <img src="/coingecko-logo.png" alt="CoinGecko" className="h-3.5 w-3.5 rounded-full" />
                <span>
                  Data by{" "}
                  <a
                    href="https://www.coingecko.com/en/api?utm_source=solify&utm_medium=referral"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[var(--jude-primary)]"
                  >
                    CoinGecko API
                  </a>{" "}
                  &amp;{" "}
                  <a
                    href="https://www.geckoterminal.com/?utm_source=solify&utm_medium=referral"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[var(--jude-primary)]"
                  >
                    GeckoTerminal
                  </a>
                </span>
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--jude-border)]">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 border-b border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 px-3 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)] sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                <span>Token</span>
                <span className="text-right">Price</span>
                <span className="text-right">24h</span>
                <span className="hidden text-right sm:block">Liquidity</span>
              </div>
              <div className="divide-y divide-[var(--jude-border)]">
                {pagedLtTokens.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-[var(--jude-fg-muted)]">
                    No CoinGecko pools returned. Pick a verified token above or paste a contract address.
                  </div>
                ) : (
                  pagedLtTokens.map((t) => {
                    const active = selectedTokenAddr?.toLowerCase() === t.address.toLowerCase();
                    return (
                      <button
                        key={t.address}
                        type="button"
                        onClick={() => handleSelectToken(t.address)}
                        className={`grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-2.5 text-left text-xs transition-colors sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] ${
                          active ? "bg-[var(--jude-primary-soft)]" : "hover:bg-[var(--jude-bg-muted)]/50"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {t.logoURI ? (
                            <img src={t.logoURI} alt="" className="h-5 w-5 shrink-0 rounded-full" />
                          ) : (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--jude-bg-muted)] text-[10px] font-bold">
                              {t.symbol.slice(0, 2)}
                            </span>
                          )}
                          <span className="min-w-0 truncate">
                            <span className="font-semibold text-[var(--jude-fg)]">{t.symbol}</span>{" "}
                            <span className="text-[11px] text-[var(--jude-fg-muted)]">{t.name}</span>
                          </span>
                        </span>
                        <span className="font-mono text-[var(--jude-fg)]">{fmtUsd(t.priceUsd)}</span>
                        <span
                          className={`font-mono ${
                            (t.priceChange24hPct ?? 0) >= 0 ? "text-[var(--jude-success)]" : "text-[var(--jude-danger)]"
                          }`}
                        >
                          {t.priceChange24hPct != null
                            ? `${t.priceChange24hPct >= 0 ? "+" : ""}${t.priceChange24hPct.toFixed(1)}%`
                            : "—"}
                        </span>
                        <span className="hidden font-mono text-[var(--jude-fg-secondary)] sm:block">
                          {fmtUsd(t.liquidityUsd)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {tableTokens.length > LT_PAGE_SIZE && (
              <div className="flex items-center justify-between text-xs text-[var(--jude-fg-muted)]">
                <span>
                  Page {ltPage} / {totalLtPages} ({tableTokens.length} tokens)
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" disabled={ltPage <= 1} onClick={() => setLtPage((p) => p - 1)}>
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ltPage >= totalLtPages}
                    onClick={() => setLtPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Primary Pay Action */}
          <div className="space-y-2 pt-1">
            <Button
              className="h-11 w-full text-sm font-bold"
              disabled={session.status !== "open" || !quote || quoteLoading}
              onClick={() => {
                if (soundEnabled) playJudeSound("click-crisp");
                setPayStatus(null);
                setPayMethod("wallet");
                setPayOpen(true);
              }}
            >
              {session.status === "settled"
                ? "Payment Settled ✓"
                : session.status === "expired"
                  ? "Payment Link Expired"
                  : quoteLoading
                    ? "Calculating best route..."
                    : quote
                      ? `Pay ${quote.estimatedPayAmountFormatted} ${quote.payToken.symbol} → $${session.amountUsd.toFixed(2)} USDC`
                      : "Select a token to pay"}
            </Button>
            <div className="flex items-center justify-between text-[11px] text-[var(--jude-fg-muted)]">
              <span>Live routing via @zipzap-protocol/sdk</span>
              <button
                type="button"
                onClick={() => session && selectedTokenAddr && fetchQuote(session, selectedChainId, selectedTokenAddr)}
                className="inline-flex items-center gap-1 hover:text-[var(--jude-fg)]"
              >
                <RefreshCw className="h-3 w-3" /> Refresh quote
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* Single Time-Locked Payment Invoice Dialog (JudeUI Dialog) */}
      <Dialog
        open={payOpen}
        onOpenChange={setPayOpen}
        title="Complete Payment"
        description={quote ? `Rate locked via ZipZap SDK · ${quote.routeLabel}` : undefined}
        size="md"
      >
        {quote && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--jude-fg-secondary)]">
                  {lockSeconds > 0 ? "Guaranteed quote rate expires in" : "Quote rate expired — refresh to continue"}
                </span>
                <span className="font-mono font-semibold text-[var(--jude-primary)]">
                  00:{String(lockSeconds).padStart(2, "0")}
                </span>
              </div>
              <Progress value={(lockSeconds / QUOTE_LOCK_SEC) * 100} />
            </div>

            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <div className="text-[11px] text-[var(--jude-fg-muted)]">You Pay ({quote.payChain.name})</div>
                <div className="mt-0.5 font-mono text-base font-bold text-[var(--jude-fg)]">
                  {quote.estimatedPayAmountFormatted} {quote.payToken.symbol}
                </div>
              </div>
              <div className="sm:text-right">
                <div className="text-[11px] text-[var(--jude-fg-muted)]">Merchant Receives</div>
                <div className="mt-0.5 font-mono text-base font-bold text-[var(--jude-primary)]">
                  ${quote.settlement.targetUsdcFormatted} USDC
                </div>
              </div>
            </div>

            <SegmentedControl
              value={payMethod}
              onChange={(v) => setPayMethod(v as "wallet" | "qr")}
              options={[
                { value: "wallet", label: "Pay with Wallet" },
                { value: "qr", label: "Scan QR Code" },
              ]}
            />

            {payMethod === "wallet" ? (
              <div className="space-y-3">
                <Button
                  className="h-11 w-full"
                  disabled={paying || lockSeconds === 0}
                  onClick={executeWalletPayment}
                >
                  {paying ? "Confirm in Wallet..." : lockSeconds === 0 ? "Rate Expired" : "Approve & Pay in Wallet"}
                </Button>
                {lockSeconds === 0 && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={async () => {
                      if (selectedTokenAddr) await fetchQuote(session, selectedChainId, selectedTokenAddr);
                      setLockSeconds(QUOTE_LOCK_SEC);
                    }}
                  >
                    Refresh Rate
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="rounded-2xl bg-white p-3 shadow-sm">
                  <img
                    src={`/api/v1/qr?text=${encodeURIComponent(qrPayload)}`}
                    alt="Solify Payment QR"
                    className="h-48 w-48"
                  />
                </div>
                <div className="text-xs font-semibold text-[var(--jude-fg)]">Scan with Mobile Wallet</div>
                <div className="w-full break-all rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] p-2 font-mono text-[10.5px] text-[var(--jude-fg-secondary)]">
                  {qrPayload}
                </div>
              </div>
            )}

            {payStatus && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  payStatus.type === "err"
                    ? "border-[var(--jude-danger)]/40 bg-[var(--jude-danger-soft)] text-[var(--jude-danger)]"
                    : payStatus.type === "ok"
                      ? "border-[var(--jude-primary)]/40 bg-[var(--jude-primary-soft)] text-[var(--jude-fg)]"
                      : "border-[var(--jude-border)] bg-[var(--jude-bg-muted)] text-[var(--jude-fg-secondary)]"
                }`}
              >
                {payStatus.msg}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
