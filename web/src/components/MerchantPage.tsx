import React, { useMemo, useState } from "react";
import { Copy, ExternalLink, Eye, EyeOff, KeyRound, Lock, Plus, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MagneticGlowButton } from "@/components/ui/button-effects";
import { Card } from "@/components/ui/card";
import { CustomScrollArea } from "@/components/ui/custom-scrollbar";
import { SegmentedControl } from "@/components/ui/free-studio";
import { Input } from "@/components/ui/inputs";
import { useToast } from "@/components/ui/overlays";
import { Badge, EmptyState, StatCard } from "@/components/ui/primitives";
import { playJudeSound } from "@/components/ui/jude-sounds";
import type { OwnedStore } from "@/lib/api";

export type MerchantSubTab = "overview" | "orders" | "links" | "products" | "webhooks" | "create";

interface MerchantPageProps {
  authToken: string | null;
  authWallet: string | null;
  stores: OwnedStore[];
  activeStoreId: string | null;
  onSelectStore: (id: string) => void;
  subTab: MerchantSubTab;
  onSubTabChange: (tab: MerchantSubTab) => void;
  onOpenWalletModal: () => void;
  onReloadStores: () => Promise<void>;
  soundEnabled: boolean;
}

const ORDERS_PAGE_SIZE = 10;
const WH_PAGE_SIZE = 5;

export function MerchantPage({
  authToken,
  authWallet,
  stores,
  activeStoreId,
  onSelectStore,
  subTab,
  onSubTabChange,
  onOpenWalletModal,
  onReloadStores,
  soundEnabled,
}: MerchantPageProps) {
  const { toast } = useToast();
  const activeStore = stores.find((s) => s.id === activeStoreId) || stores[0];

  const [revealSecret, setRevealSecret] = useState(false);
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [ordersPage, setOrdersPage] = useState(1);
  const [whPage, setWhPage] = useState(1);

  // Forms
  const [linkTitle, setLinkTitle] = useState("Pro Annual License");
  const [linkAmount, setLinkAmount] = useState("25");
  const [prodName, setProdName] = useState("");
  const [prodAmount, setProdAmount] = useState("45");
  const [prodStock, setProdStock] = useState("");
  const [prodSku, setProdSku] = useState("");
  const [prodMax, setProdMax] = useState("");
  const [webhookUrl, setWebhookUrl] = useState(activeStore?.webhookUrl || "");
  const [newStoreName, setNewStoreName] = useState("");
  const [newStoreWallet, setNewStoreWallet] = useState(authWallet || "");
  const [newStoreDesc, setNewStoreDesc] = useState("");
  const [newStoreWebhook, setNewStoreWebhook] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  React.useEffect(() => {
    setWebhookUrl(activeStore?.webhookUrl || "");
    setWhPage(1);
    setOrdersPage(1);
  }, [activeStore?.id, activeStore?.webhookUrl]);

  React.useEffect(() => {
    if (authWallet && !newStoreWallet) setNewStoreWallet(authWallet);
  }, [authWallet, newStoreWallet]);

  const copy = async (text: string, label = "Copied to clipboard") => {
    await navigator.clipboard.writeText(text);
    if (soundEnabled) playJudeSound("copy-snap");
    toast({ title: label, tone: "success" });
  };

  const filteredOrders = useMemo(() => {
    const list = activeStore?.sessions || [];
    if (orderFilter === "all") return list;
    return list.filter((s) => s.status === orderFilter);
  }, [activeStore?.sessions, orderFilter]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE));
  const pagedOrders = filteredOrders.slice((ordersPage - 1) * ORDERS_PAGE_SIZE, ordersPage * ORDERS_PAGE_SIZE);

  const deliveries = activeStore?.webhookDeliveries || [];
  const totalWhPages = Math.max(1, Math.ceil(deliveries.length / WH_PAGE_SIZE));
  const pagedDeliveries = deliveries.slice((whPage - 1) * WH_PAGE_SIZE, whPage * WH_PAGE_SIZE);

  if (!authToken || !authWallet) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--jude-primary-soft)] text-[var(--jude-primary)]">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-xl font-bold text-[var(--jude-fg)]">Connect Solana Wallet to Manage Stores</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--jude-fg-secondary)]">
            Sign a free Ed25519 message (0 gas) with Phantom, Solflare, Backpack, or OKX Wallet to access your API keys,
            1-Link URLs, stock-tracked products, and signed webhooks.
          </p>
          <div className="mt-6 flex justify-center">
            <MagneticGlowButton
              label="Connect Solana Wallet"
              bgColor="auto"
              color="auto"
              onClick={() => {
                if (soundEnabled) playJudeSound("click-crisp");
                onOpenWalletModal();
              }}
            />
          </div>
        </Card>
      </div>
    );
  }

  const rotateKeys = async () => {
    if (!activeStore) return;
    setBusy("rotate");
    try {
      const res = await fetch(`/api/v1/merchants/${encodeURIComponent(activeStore.id)}/rotate-keys`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error("Failed to rotate keys");
      await onReloadStores();
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: "API keys rotated", tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const createPaymentLink = async () => {
    if (!activeStore) return;
    setBusy("link");
    try {
      const res = await fetch("/api/v1/payment-links", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          merchantId: activeStore.id,
          title: linkTitle.trim() || "Order",
          amountUsd: Number(linkAmount || 25),
        }),
      });
      if (!res.ok) throw new Error("Failed to create link");
      await onReloadStores();
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: "1-Link Payment URL created", tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const createProduct = async () => {
    if (!activeStore) return;
    const amt = Number(prodAmount);
    if (!prodName.trim() || !Number.isFinite(amt) || amt <= 0) {
      toast({ title: "Enter product name and valid USD price", tone: "danger" });
      return;
    }
    setBusy("product");
    try {
      const res = await fetch("/api/v1/products", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          merchantId: activeStore.id,
          name: prodName.trim(),
          amountUsd: amt,
          stock: prodStock.trim() === "" ? null : Number(prodStock),
          sku: prodSku.trim() || undefined,
          maxPerOrder: prodMax.trim() === "" ? undefined : Number(prodMax),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create product");
      setProdName("");
      setProdStock("");
      setProdSku("");
      setProdMax("");
      await onReloadStores();
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: `Created "${data.product.name}"`, tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const restockProduct = async (productId: string) => {
    setBusy(`restock_${productId}`);
    try {
      const res = await fetch(`/api/v1/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ stockDelta: 10 }),
      });
      if (!res.ok) throw new Error("Restock failed");
      await onReloadStores();
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: "Added +10 stock", tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const saveWebhook = async () => {
    if (!activeStore) return;
    setBusy("webhook");
    try {
      const res = await fetch(`/api/v1/merchants/${encodeURIComponent(activeStore.id)}/webhook`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ webhookUrl: webhookUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid webhook URL");
      await onReloadStores();
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: "Webhook URL saved", tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const sendTestWebhook = async () => {
    if (!activeStore) return;
    setBusy("test_wh");
    try {
      const res = await fetch(`/api/v1/merchants/${encodeURIComponent(activeStore.id)}/webhooks/test`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test webhook failed");
      await onReloadStores();
      if (soundEnabled) playJudeSound(data.delivery?.ok ? "success-chime" : "error-buzz");
      toast({
        title: data.delivery?.ok ? `Webhook delivered (HTTP ${data.delivery.statusCode})` : `Delivery failed: ${data.delivery?.error}`,
        tone: data.delivery?.ok ? "success" : "danger",
      });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  const createStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("store");
    try {
      const res = await fetch("/api/v1/merchants", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          name: newStoreName.trim(),
          solanaSettlementWallet: newStoreWallet.trim(),
          description: newStoreDesc.trim() || undefined,
          webhookUrl: newStoreWebhook.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create store");
      setNewStoreName("");
      setNewStoreDesc("");
      setNewStoreWebhook("");
      await onReloadStores();
      onSelectStore(data.merchant.id);
      onSubTabChange("overview");
      if (soundEnabled) playJudeSound("success-chime");
      toast({ title: `Store "${data.merchant.name}" created`, tone: "success" });
    } catch (e: any) {
      toast({ title: e.message || "Error", tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Sub-navigation + Store Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto pb-1">
          <SegmentedControl
            value={subTab}
            onChange={(v) => {
              if (soundEnabled) playJudeSound("click-crisp");
              onSubTabChange(v as MerchantSubTab);
            }}
            options={[
              { value: "overview", label: "Overview" },
              { value: "orders", label: `Orders (${activeStore?.sessions?.length || 0})` },
              { value: "links", label: `1-Links (${activeStore?.paymentLinks?.length || 0})` },
              { value: "products", label: `Products (${activeStore?.products?.length || 0})` },
              { value: "webhooks", label: `Webhooks (${deliveries.length})` },
              { value: "create", label: "+ New Store" },
            ]}
          />
        </div>

        {stores.length > 0 && (
          <select
            value={activeStore?.id || ""}
            onChange={(e) => onSelectStore(e.target.value)}
            className="h-9 rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] px-3 text-xs font-semibold text-[var(--jude-fg)]"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Empty store state */}
      {!activeStore && subTab !== "create" && (
        <Card className="p-8">
          <EmptyState
            icon={<Plus className="h-5 w-5" />}
            title="Create your first Solify store"
            description="No stores found for this Solana wallet yet. Set up your store to issue API keys, 1-Link URLs, and optional stock-tracked products."
            action={<Button onClick={() => onSubTabChange("create")}>+ Create Store</Button>}
          />
        </Card>
      )}

      {/* SUB-TAB 1: OVERVIEW & API KEYS */}
      {activeStore && subTab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Paid Orders" value={String(activeStore.stats.paidOrders)} trend="up" />
            <StatCard label="Settled Solana USDC" value={`$${activeStore.stats.totalSettledUsdc.toFixed(2)}`} trend="up" />
            <StatCard label="Total Checkout Sessions" value={String(activeStore.stats.totalSessions)} trend="neutral" />
          </div>

          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--jude-primary)]" />
                <h2 className="text-base font-bold text-[var(--jude-fg)]">Store API Keys</h2>
              </div>
              <Badge variant="success">Solana USDC Settlement</Badge>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--jude-fg-secondary)]">
                  Publishable Key (Frontend Embed &amp; Checkout)
                </span>
                <Button size="sm" variant="outline" onClick={() => copy(activeStore.publishableKey, "Publishable key copied")}>
                  <Copy className="mr-1 h-3.5 w-3.5" /> Copy
                </Button>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] px-3 py-2.5 font-mono text-xs text-[var(--jude-fg)]">
                {activeStore.publishableKey}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--jude-fg-secondary)]">
                  Secret Key (Server REST API &amp; Webhook HMAC)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setRevealSecret((v) => !v)}>
                    {revealSecret ? <EyeOff className="mr-1 h-3.5 w-3.5" /> : <Eye className="mr-1 h-3.5 w-3.5" />}
                    {revealSecret ? "Hide" : "Reveal"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => copy(activeStore.secretKey, "Secret key copied")}>
                    <Copy className="mr-1 h-3.5 w-3.5" /> Copy
                  </Button>
                  <Button size="sm" variant="outline" onClick={rotateKeys} disabled={busy === "rotate"}>
                    <RefreshCw className="mr-1 h-3.5 w-3.5" /> Rotate
                  </Button>
                </div>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] px-3 py-2.5 font-mono text-xs text-[var(--jude-fg)]">
                {revealSecret ? activeStore.secretKey : `${activeStore.secretKey.slice(0, 14)}${"•".repeat(20)}`}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* SUB-TAB 2: RECENT ORDERS */}
      {activeStore && subTab === "orders" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--jude-border)] px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[var(--jude-fg)]">Recent Orders &amp; Checkout Sessions</h2>
              <p className="text-xs text-[var(--jude-fg-secondary)]">Every payment settles directly into your Solana USDC wallet.</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["all", "settled", "submitted", "open", "expired"].map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={orderFilter === st ? "primary" : "outline"}
                  onClick={() => {
                    setOrderFilter(st);
                    setOrdersPage(1);
                  }}
                >
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </Button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 text-[11px] uppercase tracking-wider text-[var(--jude-fg-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Item</th>
                  <th className="px-4 py-2.5">Session</th>
                  <th className="px-4 py-2.5">Settlement</th>
                  <th className="px-4 py-2.5">Route</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--jude-border)]">
                {pagedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--jude-fg-muted)]">
                      No matching orders yet.
                    </td>
                  </tr>
                ) : (
                  pagedOrders.map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--jude-bg-muted)]/40">
                      <td className="px-4 py-3 font-medium text-[var(--jude-fg)]">{s.itemName}</td>
                      <td className="px-4 py-3 font-mono text-[var(--jude-fg-secondary)]">{s.id}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-[var(--jude-primary)]">
                        ${s.amountUsd.toFixed(2)} USDC
                      </td>
                      <td className="px-4 py-3 text-[var(--jude-fg-secondary)]">
                        {s.payment ? `${s.payment.payAmountFormatted} ${s.payment.payTokenSymbol} (${s.payment.payChainName})` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={s.status === "settled" ? "success" : s.status === "expired" ? "danger" : "default"}
                          size="sm"
                        >
                          {s.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={`/checkout/${encodeURIComponent(s.id)}`}
                          className="inline-flex items-center gap-1 font-medium text-[var(--jude-primary)] hover:underline"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {filteredOrders.length > ORDERS_PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-[var(--jude-border)] px-5 py-3 text-xs text-[var(--jude-fg-secondary)]">
              <span>
                Page {ordersPage} / {totalOrderPages} ({filteredOrders.length} total)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={ordersPage <= 1} onClick={() => setOrdersPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={ordersPage >= totalOrderPages}
                  onClick={() => setOrdersPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* SUB-TAB 3: 1-LINK PAYMENT URLS */}
      {activeStore && subTab === "links" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h2 className="text-base font-bold text-[var(--jude-fg)]">Create Reusable 1-Link URL</h2>
            <p className="text-xs text-[var(--jude-fg-secondary)]">
              Permanent checkout link you can share anywhere. Each buyer gets a unique 15-minute session slug.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Title</label>
              <Input value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Amount (USD)</label>
              <Input type="number" step="0.01" value={linkAmount} onChange={(e) => setLinkAmount(e.target.value)} />
            </div>
            <Button className="w-full" onClick={createPaymentLink} disabled={busy === "link"}>
              {busy === "link" ? "Creating..." : "Create 1-Link Payment URL"}
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold text-[var(--jude-fg)]">Active 1-Link Payment URLs</h2>
            <CustomScrollArea maxHeight={320} edgeFade>
              <div className="space-y-2.5 pr-1">
                {(activeStore.paymentLinks || []).length === 0 ? (
                  <p className="text-xs text-[var(--jude-fg-muted)]">No 1-Link URLs yet.</p>
                ) : (
                  activeStore.paymentLinks.map((l) => (
                    <div
                      key={l.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--jude-fg)]">
                          {l.title} <span className="font-mono text-[var(--jude-primary)]">${l.amountUsd.toFixed(2)}</span>
                        </div>
                        <div className="truncate font-mono text-[11px] text-[var(--jude-fg-muted)]">{l.url}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => copy(l.url, "Payment link copied")}>
                          Copy
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => window.open(`/pay/${l.id}`, "_blank")}>
                          Open ↗
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CustomScrollArea>
          </Card>
        </div>
      )}

      {/* SUB-TAB 4: PRODUCTS & OPTIONAL STOCK */}
      {activeStore && subTab === "products" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--jude-fg)]">Create Product (Optional Stock)</h2>
              <Badge variant="default">15m Soft-Reserve</Badge>
            </div>
            <p className="text-xs text-[var(--jude-fg-secondary)]">
              Leave <strong>Stock</strong> blank for unlimited items, or enter a limit. Open sessions reserve units for
              15m and auto-release if expired.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Product Name</label>
              <Input value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="e.g. Limited Hardware Key" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Price (USD)</label>
                <Input type="number" step="0.01" value={prodAmount} onChange={(e) => setProdAmount(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Stock (Optional)</label>
                <Input type="number" value={prodStock} onChange={(e) => setProdStock(e.target.value)} placeholder="Unlimited" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">SKU (Optional)</label>
                <Input value={prodSku} onChange={(e) => setProdSku(e.target.value)} placeholder="HW-01" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Max Per Order</label>
                <Input type="number" value={prodMax} onChange={(e) => setProdMax(e.target.value)} placeholder="No limit" />
              </div>
            </div>
            <Button className="w-full" onClick={createProduct} disabled={busy === "product"}>
              {busy === "product" ? "Creating..." : "Create Product"}
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold text-[var(--jude-fg)]">Catalog &amp; Live Inventory</h2>
            <CustomScrollArea maxHeight={340} edgeFade>
              <div className="space-y-2.5 pr-1">
                {(activeStore.products || []).length === 0 ? (
                  <p className="text-xs text-[var(--jude-fg-muted)]">No products yet.</p>
                ) : (
                  activeStore.products.map((p) => {
                    const unlimited = p.stock === null;
                    const soldOut = !unlimited && (p.availableStock ?? 0) <= 0;
                    const snippet = `<button data-solify-key="${activeStore.publishableKey}" data-solify-product="${p.id}" data-quantity="1">Buy ${p.name}</button>`;
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--jude-fg)]">
                            <span>{p.name}</span>
                            <span className="font-mono text-[var(--jude-primary)]">${p.amountUsd.toFixed(2)}</span>
                            <Badge variant={unlimited ? "default" : soldOut ? "danger" : "success"} size="sm">
                              {unlimited ? "Unlimited" : soldOut ? "Sold Out" : `${p.availableStock}/${p.stock} left`}
                            </Badge>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--jude-fg-muted)]">
                            {p.id} {p.sku ? `· ${p.sku}` : ""} · Sold: {p.soldCount} · Reserved: {p.reservedCount}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          {!unlimited && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy === `restock_${p.id}`}
                              onClick={() => restockProduct(p.id)}
                            >
                              +10
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => copy(snippet, "Embed snippet copied")}>
                            Copy Embed
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CustomScrollArea>
          </Card>
        </div>
      )}

      {/* SUB-TAB 5: WEBHOOKS */}
      {activeStore && subTab === "webhooks" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--jude-fg)]">Webhook Endpoint &amp; Events</h2>
              <Badge variant="success">HMAC-SHA256 Signed</Badge>
            </div>
            <div className="flex gap-2">
              <Input
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://yourstore.com/webhooks/solify"
                className="font-mono text-xs"
              />
              <Button onClick={saveWebhook} disabled={busy === "webhook"}>
                Save
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={sendTestWebhook} disabled={busy === "test_wh"}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {busy === "test_wh" ? "Sending..." : "Send Test Event"}
            </Button>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                "checkout.session.created",
                "checkout.session.submitted",
                "checkout.session.settled",
                "checkout.session.expired",
                "product.stock_updated",
                "product.out_of_stock",
              ].map((ev) => (
                <Badge key={ev} variant={ev.includes("settled") ? "success" : "default"} size="sm" className="font-mono">
                  {ev}
                </Badge>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--jude-fg)]">Recent Deliveries</h2>
              <Badge variant="default">5 per page</Badge>
            </div>
            <CustomScrollArea maxHeight={300} edgeFade>
              <div className="space-y-2 pr-1">
                {pagedDeliveries.length === 0 ? (
                  <p className="text-xs text-[var(--jude-fg-muted)]">No webhook deliveries yet.</p>
                ) : (
                  pagedDeliveries.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-3 font-mono text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--jude-fg)]">{d.event}</span>
                        <Badge variant={d.ok ? "success" : "danger"} size="sm">
                          {d.ok ? `HTTP ${d.statusCode}` : d.error || "Failed"}
                        </Badge>
                      </div>
                      <div className="mt-1 truncate text-[11px] text-[var(--jude-fg-muted)]">
                        {d.url} · {d.attempts}x · {d.durationMs}ms · {new Date(d.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CustomScrollArea>
            {deliveries.length > WH_PAGE_SIZE && (
              <div className="mt-3 flex items-center justify-between text-xs text-[var(--jude-fg-secondary)]">
                <span>
                  Page {whPage} / {totalWhPages} ({deliveries.length} total)
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" disabled={whPage <= 1} onClick={() => setWhPage((p) => p - 1)}>
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={whPage >= totalWhPages}
                    onClick={() => setWhPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SUB-TAB 6: CREATE NEW STORE */}
      {subTab === "create" && (
        <Card className="max-w-lg p-6">
          <h2 className="mb-1 text-base font-bold text-[var(--jude-fg)]">Create Merchant Store</h2>
          <p className="mb-4 text-xs text-[var(--jude-fg-secondary)]">
            Your connected Solana wallet owns this store and is pre-filled as the USDC settlement address.
          </p>
          <form onSubmit={createStore} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Store Name</label>
              <Input required value={newStoreName} onChange={(e) => setNewStoreName(e.target.value)} placeholder="Acme Digital" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">
                Solana USDC Settlement Wallet
              </label>
              <Input
                required
                className="font-mono text-xs"
                value={newStoreWallet}
                onChange={(e) => setNewStoreWallet(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Description (Optional)</label>
              <Input value={newStoreDesc} onChange={(e) => setNewStoreDesc(e.target.value)} placeholder="SaaS, digital downloads, merch" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">Webhook URL (Optional)</label>
              <Input
                className="font-mono text-xs"
                value={newStoreWebhook}
                onChange={(e) => setNewStoreWebhook(e.target.value)}
                placeholder="https://yourstore.com/webhooks/solify"
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy === "store"}>
              {busy === "store" ? "Creating Store..." : "Create Store & Issue API Keys"}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
