import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { LogOut, Moon, Sun, Volume2, VolumeX, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DropdownMenu, ToastProvider, useToast } from "@/components/ui/overlays";
import { Badge } from "@/components/ui/primitives";
import { playJudeSound } from "@/components/ui/jude-sounds";
import { CheckoutPage } from "@/components/CheckoutPage";
import { DocsPage, type DocsTab } from "@/components/DocsPage";
import { MerchantPage, type MerchantSubTab } from "@/components/MerchantPage";
import { OverviewPage } from "@/components/OverviewPage";
import { shortAddr, type OwnedStore } from "@/lib/api";
import { discoverSolanaWallets, signInWithSolanaAdapter, type SolanaAdapter } from "@/lib/wallets";

type MainTab = "home" | "merchant" | "docs" | "checkout";

interface ParsedRoute {
  tab: MainTab;
  merchantSub: MerchantSubTab;
  docsTab: DocsTab;
  sessionId?: string;
  linkId?: string;
}

const MERCHANT_SLUGS: Record<MerchantSubTab, string> = {
  overview: "/merchant",
  orders: "/merchant/orders",
  links: "/merchant/links",
  products: "/merchant/products",
  webhooks: "/merchant/webhooks",
  create: "/merchant/new-store",
};

const DOCS_SLUGS: Record<DocsTab, string> = {
  html: "/docs",
  react: "/docs/react",
  api: "/docs/api",
  webhooks: "/docs/webhooks",
};

function parseRoute(pathname: string): ParsedRoute {
  const clean = (pathname || "/").replace(/\/+$/, "") || "/";
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] === "checkout" && parts[1]) {
    return { tab: "checkout", merchantSub: "overview", docsTab: "html", sessionId: parts[1] };
  }
  if (parts[0] === "pay" && parts[1] && parts[2]) {
    return { tab: "checkout", merchantSub: "overview", docsTab: "html", linkId: parts[1], sessionId: parts[2] };
  }
  if (parts[0] === "pay" && parts[1]) {
    return { tab: "checkout", merchantSub: "overview", docsTab: "html", linkId: parts[1] };
  }
  if (parts[0] === "merchant") {
    const subMap: Record<string, MerchantSubTab> = {
      "": "overview",
      overview: "overview",
      orders: "orders",
      links: "links",
      products: "products",
      webhooks: "webhooks",
      "new-store": "create",
      create: "create",
    };
    return { tab: "merchant", merchantSub: subMap[parts[1] || ""] || "overview", docsTab: "html" };
  }
  if (parts[0] === "docs" || parts[0] === "integrate") {
    const tabMap: Record<string, DocsTab> = {
      "": "html",
      html: "html",
      react: "react",
      api: "api",
      webhooks: "webhooks",
    };
    return { tab: "docs", merchantSub: "overview", docsTab: tabMap[parts[1] || ""] || "html" };
  }
  return { tab: "home", merchantSub: "overview", docsTab: "html" };
}

function SolifyAppInner() {
  const { toast } = useToast();
  const search = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const isEmbed = search.get("embed") === "1";
  const defaultChainId = Number(search.get("chain") || 1) || 1;

  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseRoute(typeof window !== "undefined" ? window.location.pathname : "/")
  );
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : true
  );
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Auth & Merchant stores
  const [authToken, setAuthToken] = useState<string | null>(() => sessionStorage.getItem("solify_auth_token"));
  const [authWallet, setAuthWallet] = useState<string | null>(null);
  const [stores, setStores] = useState<OwnedStore[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);

  // Wallet modal
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletAdapters, setWalletAdapters] = useState<SolanaAdapter[]>([]);
  const [walletBusy, setWalletBusy] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const pushPath = useCallback(
    (nextPath: string, title: string) => {
      if (isEmbed) return;
      document.title = title;
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ path: nextPath }, "", nextPath);
      }
    },
    [isEmbed]
  );

  const navigateMain = (tab: MainTab) => {
    if (soundEnabled) playJudeSound("click-crisp");
    if (tab === "home") {
      setRoute((r) => ({ ...r, tab: "home" }));
      pushPath("/", "Solify — Accept Any Token. Settle in Solana USDC.");
    } else if (tab === "merchant") {
      setRoute((r) => ({ ...r, tab: "merchant" }));
      pushPath(MERCHANT_SLUGS[route.merchantSub], "Merchant Console — Solify");
    } else if (tab === "docs") {
      setRoute((r) => ({ ...r, tab: "docs" }));
      pushPath(DOCS_SLUGS[route.docsTab], "Docs — Solify");
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  };

  const navigateMerchantSub = (sub: MerchantSubTab) => {
    setRoute((r) => ({ ...r, tab: "merchant", merchantSub: sub }));
    pushPath(MERCHANT_SLUGS[sub], `Merchant Console · ${sub} — Solify`);
  };

  const navigateDocsTab = (tab: DocsTab) => {
    setRoute((r) => ({ ...r, tab: "docs", docsTab: tab }));
    pushPath(DOCS_SLUGS[tab], `Docs · ${tab.toUpperCase()} — Solify`);
  };

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("solify_theme", next ? "dark" : "light");
    } catch {}
    if (soundEnabled) playJudeSound("click-crisp");
  };

  const loadOwnedStores = useCallback(async (tokenOverride?: string | null) => {
    const tok = tokenOverride ?? authToken;
    if (!tok) return;
    const res = await fetch("/api/v1/merchants/mine", {
      headers: { Authorization: `Bearer ${tok}` },
    });
    if (res.status === 401) {
      sessionStorage.removeItem("solify_auth_token");
      setAuthToken(null);
      setAuthWallet(null);
      setStores([]);
      return;
    }
    const data = await res.json();
    if (res.ok && Array.isArray(data.stores)) {
      setAuthWallet(data.wallet);
      setStores(data.stores);
      setActiveStoreId((prev) => (prev && data.stores.some((s: OwnedStore) => s.id === prev) ? prev : data.stores[0]?.id || null));
    }
  }, [authToken]);

  // Restore saved Solana wallet session (skip in embed mode)
  useEffect(() => {
    if (isEmbed || !authToken) return;
    loadOwnedStores(authToken);
  }, [isEmbed, authToken, loadOwnedStores]);

  const openWalletModal = () => {
    setWalletError(null);
    setWalletAdapters(discoverSolanaWallets());
    setWalletModalOpen(true);
  };

  const handleWalletSignIn = async (adapter: SolanaAdapter) => {
    setWalletBusy(adapter.id);
    setWalletError(null);
    try {
      const session = await signInWithSolanaAdapter(adapter);
      sessionStorage.setItem("solify_auth_token", session.token);
      setAuthToken(session.token);
      setAuthWallet(session.wallet);
      await loadOwnedStores(session.token);
      setWalletModalOpen(false);
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: `Signed in as ${shortAddr(session.wallet)}`, tone: "success" });
    } catch (err: any) {
      if (soundEnabled) playJudeSound("error-buzz");
      setWalletError(err?.message || "Wallet sign-in failed");
    } finally {
      setWalletBusy(null);
    }
  };

  const signOut = async () => {
    if (authToken) {
      fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    sessionStorage.removeItem("solify_auth_token");
    setAuthToken(null);
    setAuthWallet(null);
    setStores([]);
    setActiveStoreId(null);
    if (soundEnabled) playJudeSound("click-crisp");
    toast({ title: "Signed out", tone: "info" });
  };

  const activeStore = stores.find((s) => s.id === activeStoreId) || stores[0];
  const hideChrome = isEmbed || route.tab === "checkout";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--jude-bg)] text-[var(--jude-fg)]">
      {/* Top Sticky Header */}
      {!hideChrome && (
        <header className="sticky top-0 z-30 border-b border-[var(--jude-border)] bg-[var(--jude-bg)]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
            <button
              type="button"
              onClick={() => navigateMain("home")}
              className="flex items-center gap-2.5 justify-self-start text-left cursor-pointer"
            >
              <img src="/favicon.svg" alt="Solify" className="h-7 w-7 rounded-lg" />
              <span className="text-base font-extrabold tracking-tight text-[var(--jude-fg)]">Solify</span>
            </button>

            <nav
              aria-label="Primary navigation"
              className="order-3 flex w-full justify-center md:order-2 md:w-auto"
            >
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-1 shadow-[var(--jude-shadow-xs)]">
                {(
                  [
                    { value: "home", label: "Overview" },
                    { value: "merchant", label: "Merchant Console" },
                    { value: "docs", label: "Docs" },
                  ] as const
                ).map((item) => {
                  const active = (route.tab === "checkout" ? "home" : route.tab) === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => navigateMain(item.value)}
                      className={`relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "text-[var(--jude-primary-fg)]"
                          : "text-[var(--jude-fg-secondary)] hover:text-[var(--jude-fg)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="solify-header-nav-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-[var(--jude-primary)] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="order-2 flex items-center justify-end gap-2 justify-self-end md:order-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? "Mute UI sounds" : "Enable UI sounds"}
                aria-label="Toggle UI sounds"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={toggleTheme}
                title="Toggle Light / Dark Mode"
                aria-label="Toggle Light / Dark Mode"
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </Button>

              {authWallet ? (
                <DropdownMenu
                  align="end"
                  trigger={
                    <Button size="sm" variant="outline" className="font-mono text-xs">
                      <Wallet className="mr-1.5 h-3.5 w-3.5 text-[var(--jude-primary)]" />
                      {shortAddr(authWallet)}
                    </Button>
                  }
                  items={[
                    {
                      id: "copy-wallet",
                      label: "Copy Wallet Address",
                      onSelect: async () => {
                        await navigator.clipboard.writeText(authWallet);
                        if (soundEnabled) playJudeSound("copy-snap");
                        toast({ title: "Wallet address copied", tone: "success" });
                      },
                    },
                    { id: "switch-wallet", label: "Switch Wallet", onSelect: openWalletModal },
                    { id: "sign-out", label: "Disconnect / Logout", danger: true, icon: <LogOut className="h-3.5 w-3.5" />, onSelect: signOut },
                  ]}
                />
              ) : (
                <Button size="sm" onClick={openWalletModal}>
                  <Wallet className="mr-1.5 h-3.5 w-3.5" /> Connect Wallet
                </Button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Standalone Checkout Mini Header */}
      {!isEmbed && route.tab === "checkout" && (
        <div className="border-b border-[var(--jude-border)] bg-[var(--jude-bg-elevated)]/80 px-4 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <button type="button" onClick={() => navigateMain("home")} className="flex items-center gap-2">
              <img src="/favicon.svg" alt="Solify" className="h-6 w-6 rounded-md" />
              <span className="text-sm font-bold text-[var(--jude-fg)]">Solify Checkout</span>
            </button>
            <Badge variant="success" dot>
              100% Solana USDC
            </Badge>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={isEmbed ? "w-full p-3 sm:p-4" : "mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-8"}>
        {route.tab === "home" && (
          <OverviewPage
            onGoMerchant={() => navigateMain("merchant")}
            onGoDocs={() => navigateMain("docs")}
            soundEnabled={soundEnabled}
          />
        )}
        {route.tab === "merchant" && (
          <MerchantPage
            authToken={authToken}
            authWallet={authWallet}
            stores={stores}
            activeStoreId={activeStoreId}
            onSelectStore={setActiveStoreId}
            subTab={route.merchantSub}
            onSubTabChange={navigateMerchantSub}
            onOpenWalletModal={openWalletModal}
            onReloadStores={() => loadOwnedStores()}
            soundEnabled={soundEnabled}
          />
        )}
        {route.tab === "docs" && (
          <DocsPage
            activeTab={route.docsTab}
            onTabChange={navigateDocsTab}
            activeStore={activeStore}
            soundEnabled={soundEnabled}
          />
        )}
        {route.tab === "checkout" && (
          <CheckoutPage
            sessionId={route.sessionId}
            linkId={route.linkId}
            isEmbed={isEmbed}
            defaultChainId={defaultChainId}
            soundEnabled={soundEnabled}
          />
        )}
      </main>

      {/* Footer with Official CoinGecko Logo & Attribution */}
      {!isEmbed && (
        <footer className="border-t border-[var(--jude-border)] bg-[var(--jude-bg-elevated)]/60 px-4 py-5 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 text-xs text-[var(--jude-fg-muted)] sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <img src="/favicon.svg" alt="Solify" className="h-4 w-4 rounded" />
              <strong className="text-[var(--jude-fg)]">Solify</strong>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="https://www.coingecko.com/en/api?utm_source=solify&utm_medium=referral"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] px-3 py-1 text-[11.5px] font-medium text-[var(--jude-fg)] transition-colors hover:border-[var(--jude-primary)]"
              >
                <img src="/coingecko-logo.png" alt="CoinGecko" className="h-4 w-4 rounded-full" />
                <span>
                  Data provided by <strong>CoinGecko</strong> · Powered by CoinGecko API
                </span>
              </a>
              <span>
                On-chain DEX data via{" "}
                <a
                  href="https://www.geckoterminal.com/?utm_source=solify&utm_medium=referral"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[var(--jude-primary)]"
                >
                  GeckoTerminal
                </a>
              </span>
              <a
                href="https://www.coingecko.com/?utm_source=solify&utm_medium=referral"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[var(--jude-primary)]"
              >
                CoinGecko.com
              </a>
            </div>
          </div>
        </footer>
      )}

      {/* Solana Wallet Adapter Sign-In Dialog */}
      <Dialog
        open={walletModalOpen}
        onOpenChange={setWalletModalOpen}
        title="Connect Solana Wallet"
        description="Select a Solana wallet adapter to sign in (0 gas) and manage your Solify stores and API keys."
        size="sm"
      >
        <div className="space-y-2.5">
          {walletAdapters.length === 0 ? (
            <div className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] p-4 text-center text-xs text-[var(--jude-fg-secondary)]">
              No Solana browser wallet detected. Install Phantom, Solflare, Backpack, or OKX Wallet and refresh.
            </div>
          ) : (
            walletAdapters.map((a) => (
              <button
                key={a.id}
                type="button"
                disabled={Boolean(walletBusy)}
                onClick={() => handleWalletSignIn(a)}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 px-3.5 py-2.5 text-sm font-semibold text-[var(--jude-fg)] transition-colors hover:border-[var(--jude-primary)]"
              >
                <span className="flex items-center gap-2.5">
                  <img src={a.icon} alt="" className="h-6 w-6 rounded-md" />
                  <span>{a.name}</span>
                </span>
                <Badge variant="default" size="sm">
                  {walletBusy === a.id ? "Signing..." : "Connect"}
                </Badge>
              </button>
            ))
          )}
          {walletError && (
            <div className="rounded-lg border border-[var(--jude-danger)]/40 bg-[var(--jude-danger-soft)] px-3 py-2 text-xs text-[var(--jude-danger)]">
              {walletError}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SolifyAppInner />
    </ToastProvider>
  );
}
