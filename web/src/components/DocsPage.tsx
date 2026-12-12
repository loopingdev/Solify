import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Play, Terminal } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomScrollArea } from "@/components/ui/custom-scrollbar";
import { SegmentedControl } from "@/components/ui/free-studio";
import { Input } from "@/components/ui/inputs";
import { useToast } from "@/components/ui/overlays";
import { Badge } from "@/components/ui/primitives";
import { playJudeSound } from "@/components/ui/jude-sounds";
import type { OwnedStore } from "@/lib/api";

export type DocsTab = "html" | "react" | "api" | "webhooks";

interface DocsPageProps {
  activeTab: DocsTab;
  onTabChange: (tab: DocsTab) => void;
  activeStore?: OwnedStore;
  soundEnabled: boolean;
}

export function DocsPage({ activeTab, onTabChange, activeStore, soundEnabled }: DocsPageProps) {
  const { toast } = useToast();
  const origin = typeof window !== "undefined" ? window.location.origin : "https://solify-eight.vercel.app";
  const pubKey = activeStore?.publishableKey || "pk_solify_demo_hackathon_2026";
  const secKey = activeStore?.secretKey || "sk_solify_demo_hackathon_2026";
  const storeName = activeStore?.name || "Pro Annual";
  const sampleProdId = activeStore?.products?.[0]?.id || "prod_solify_demo_hwkey";

  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Interactive API Playground state
  const [pgPreset, setPgPreset] = useState("session_adhoc");
  const [pgMethod, setPgMethod] = useState("POST");
  const [pgPath, setPgPath] = useState("/api/v1/checkout/sessions");
  const [pgApiKey, setPgApiKey] = useState(secKey);
  const [pgBody, setPgBody] = useState(
    JSON.stringify(
      {
        amountUsd: 29.0,
        itemName: "Pro Annual License",
        orderId: "ORD-1042",
        expiresInMinutes: 15,
        metadata: { plan: "pro", source: "playground" },
      },
      null,
      2
    )
  );
  const [pgLoading, setPgLoading] = useState(false);
  const [pgStatus, setPgStatus] = useState<{ code: number; text: string; ok: boolean; ms: number } | null>(null);
  const [pgResp, setPgResp] = useState("// Click \"Send Request\" to test this endpoint live against Solify.");
  const [pgCheckoutUrl, setPgCheckoutUrl] = useState<string | null>(null);
  const [lastSessionId, setLastSessionId] = useState<string | null>(null);
  const [lastProductId, setLastProductId] = useState<string>(sampleProdId);

  useEffect(() => {
    setPgApiKey(secKey);
    setLastProductId(sampleProdId);
  }, [secKey, sampleProdId]);

  const copyText = async (id: string, text: string, label = "Copied to clipboard") => {
    await navigator.clipboard.writeText(text);
    if (soundEnabled) playJudeSound("copy-snap");
    setCopiedId(id);
    toast({ title: label, tone: "success" });
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const snippets: Record<DocsTab, { title: string; code: string }> = {
    html: {
      title: "HTML Drop-In Button (Unlimited or Stock-Tracked)",
      code: `<script src="${origin}/embed.js"></script>

<!-- Option A: Unlimited ad-hoc checkout -->
<button
  data-solify-key="${pubKey}"
  data-amount="25"
  data-item="${storeName} License"
  data-chain="1"
>
  Pay with Any Crypto
</button>

<!-- Option B: Stock-tracked product (auto-reserves 15m, blocks if sold out) -->
<button
  data-solify-key="${pubKey}"
  data-solify-product="${sampleProdId}"
  data-quantity="1"
>
  Buy Limited Hardware Key
</button>`,
    },
    react: {
      title: "React / Next.js (window.Solify SDK)",
      code: `// 1. Add <script src="${origin}/embed.js" /> in layout
// 2. Check live stock (optional) & open Solify Checkout modal:
export function PayButton() {
  const handlePay = async () => {
    const prod = await window.Solify.getProduct("${sampleProdId}");
    if (!prod.inStock) return alert("Sold out!");

    window.Solify.openCheckout({
      apiKey: "${pubKey}",
      productId: "${sampleProdId}", // or pass amountUsd + itemName
      quantity: 1,
      metadata: { cartId: "cart_101" },
      defaultChainId: 1,
      onSettled: ({ sessionId, txHash, amountUsd }) => {
        console.log("Solana USDC settled:", sessionId, amountUsd, txHash);
      },
      onExpired: ({ sessionId }) => {
        console.log("15m session expired (stock released):", sessionId);
      },
    });
  };
  return <button onClick={handlePay}>Pay with Any Crypto</button>;
}`,
    },
    api: {
      title: "REST API — Checkout Sessions & Optional Stock",
      code: `# 1. Create a checkout session (ad-hoc unlimited)
curl -X POST ${origin}/api/v1/checkout/sessions \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${secKey}" \\
  -d '{"amountUsd": 49.00, "itemName": "${storeName} Plan", "orderId": "ORD-991", "metadata": {"sku": "PRO-1"}}'

# 2. Optional: Create a stock-tracked product (omit stock or set null for unlimited)
curl -X POST ${origin}/api/v1/products \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${secKey}" \\
  -d '{"name": "Limited Hardware Key", "amountUsd": 45, "stock": 25, "sku": "HW-01", "maxPerOrder": 5}'

# 3. Checkout using productId (reserves stock for 15m; returns 409 if sold out)
curl -X POST ${origin}/api/v1/checkout/sessions \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${pubKey}" \\
  -d '{"productId": "${sampleProdId}", "quantity": 1, "orderId": "ORD-992"}'

# 4. Restock (+10) or switch to unlimited (stock: null)
curl -X PATCH ${origin}/api/v1/products/${sampleProdId} \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${secKey}" \\
  -d '{"stockDelta": 10}'`,
    },
    webhooks: {
      title: "Signed Webhook Handler (Node.js / Express)",
      code: `import crypto from "node:crypto";

// Events: checkout.session.{created,submitted,settled,expired}
//         product.{stock_updated,out_of_stock}
app.post("/webhooks/solify", express.raw({ type: "application/json" }), (req, res) => {
  const sig = req.header("x-solify-signature") || "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.split("=")));
  const expected = crypto
    .createHmac("sha256", process.env.SOLIFY_SECRET_KEY)
    .update(\`\${parts.t}.\${req.body.toString("utf8")}\`)
    .digest("hex");

  if (!parts.v1 || !crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected))) {
    return res.status(401).send("Invalid signature");
  }

  const { event, data } = JSON.parse(req.body.toString("utf8"));
  if (event === "checkout.session.settled") {
    // Fulfill order — USDC confirmed on Solana (data.session.metadata included)
  } else if (event === "checkout.session.expired") {
    // 15m window elapsed — reserved stock auto-released
  } else if (event === "product.out_of_stock") {
    // Mark item Sold Out in your storefront (data.product.id)
  }
  res.json({ received: true });
});`,
    },
  };

  const applyPreset = (key: string) => {
    if (soundEnabled) playJudeSound("click-crisp");
    setPgPreset(key);
    const pid = lastProductId || "prod_solify_demo_hwkey";
    const sid = lastSessionId || "cs_SESSION_ID";
    const presets: Record<string, { method: string; path: string; body: any }> = {
      session_adhoc: {
        method: "POST",
        path: "/api/v1/checkout/sessions",
        body: {
          amountUsd: 29.0,
          itemName: "Pro Annual License",
          orderId: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
          expiresInMinutes: 15,
          metadata: { plan: "pro", source: "playground" },
        },
      },
      session_product: {
        method: "POST",
        path: "/api/v1/checkout/sessions",
        body: { productId: pid, quantity: 1, orderId: `DROP-${Math.floor(1000 + Math.random() * 9000)}` },
      },
      session_get: { method: "GET", path: `/api/v1/checkout/sessions/${sid}`, body: null },
      product_create: {
        method: "POST",
        path: "/api/v1/products",
        body: { name: "Limited Merch Hoodie", amountUsd: 55.0, stock: 10, sku: "HOODIE-01", maxPerOrder: 2 },
      },
      product_list: { method: "GET", path: "/api/v1/products", body: null },
      product_get: { method: "GET", path: `/api/v1/products/${pid}`, body: null },
      product_restock: { method: "PATCH", path: `/api/v1/products/${pid}`, body: { stockDelta: 10 } },
      health: { method: "GET", path: "/api/v1/health", body: null },
    };
    const p = presets[key];
    if (!p) return;
    setPgMethod(p.method);
    setPgPath(p.path);
    setPgBody(p.body ? JSON.stringify(p.body, null, 2) : "");
  };

  const sendPlaygroundRequest = async () => {
    if (!pgPath.startsWith("/api/")) {
      setPgResp(JSON.stringify({ error: "Path must start with /api/" }, null, 2));
      return;
    }
    setPgLoading(true);
    setPgCheckoutUrl(null);
    if (soundEnabled) playJudeSound("click-crisp");
    const t0 = performance.now();
    try {
      const headers: Record<string, string> = {};
      if (pgApiKey.trim()) headers["x-api-key"] = pgApiKey.trim();
      const hasBody = pgMethod === "POST" || pgMethod === "PATCH" || pgMethod === "PUT";
      if (hasBody && pgBody.trim()) {
        JSON.parse(pgBody);
        headers["Content-Type"] = "application/json";
      }
      const res = await fetch(pgPath, {
        method: pgMethod,
        headers,
        body: hasBody && pgBody.trim() ? pgBody : undefined,
      });
      const ms = Math.round(performance.now() - t0);
      const raw = await res.text();
      let parsed: any;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = { raw };
      }
      setPgStatus({ code: res.status, text: res.statusText || "", ok: res.ok, ms });
      setPgResp(JSON.stringify(parsed, null, 2));
      if (parsed?.sessionId) setLastSessionId(parsed.sessionId);
      if (parsed?.product?.id) setLastProductId(parsed.product.id);
      if (parsed?.checkoutUrl) setPgCheckoutUrl(parsed.checkoutUrl);
      if (soundEnabled) playJudeSound(res.ok ? "success-chime" : "error-buzz");
    } catch (err: any) {
      setPgStatus({ code: 0, text: "Error", ok: false, ms: Math.round(performance.now() - t0) });
      setPgResp(JSON.stringify({ error: err?.message || "Request failed" }, null, 2));
    } finally {
      setPgLoading(false);
    }
  };

  const openQuickModal = () => {
    if (soundEnabled) playJudeSound("click-crisp");
    const solify = (window as any).Solify;
    if (solify?.openCheckout) {
      solify.openCheckout({
        apiKey: pubKey,
        productId: sampleProdId,
        quantity: 1,
        orderId: "DEMO-DOCS-01",
      });
    }
  };

  const activeSnippet = snippets[activeTab];

  return (
    <div className="space-y-6 pb-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Integration Snippets */}
        <Card className="p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--jude-fg)]">Developer Docs &amp; Store Integration</h2>
              <p className="mt-0.5 text-xs text-[var(--jude-fg-secondary)]">
                Accept any token across 50+ chains, optionally track limited stock, and settle 100% in Solana USDC.
              </p>
            </div>
            <Badge variant="default">Zero Web3 Boilerplate</Badge>
          </div>

          <div className="mb-4 overflow-x-auto pb-1">
            <SegmentedControl
              value={activeTab}
              onChange={(v) => {
                if (soundEnabled) playJudeSound("click-crisp");
                onTabChange(v as DocsTab);
              }}
              options={[
                { value: "html", label: "HTML (1-Line)" },
                { value: "react", label: "React / Next.js" },
                { value: "api", label: "REST API" },
                { value: "webhooks", label: "Webhooks" },
              ]}
            />
          </div>

          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
              {activeSnippet.title}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyText(activeTab, activeSnippet.code, "Snippet copied")}
            >
              {copiedId === activeTab ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copiedId === activeTab ? "Copied" : "Copy"}
            </Button>
          </div>

          <CustomScrollArea maxHeight={340} edgeFade>
            <pre className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] p-4 font-mono text-xs leading-relaxed text-[var(--jude-fg)]">
              <code>{activeSnippet.code}</code>
            </pre>
          </CustomScrollArea>
        </Card>

        {/* Real Merchant Storefront Demo Card */}
        <div className="lg:col-span-5">
          <BorderBeam radius="2xl" duration={10} color="var(--jude-primary)">
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--jude-fg)]">Real Merchant Storefront Demo</h2>
                <Badge variant="success">demo/ · Live</Badge>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-[var(--jude-fg-secondary)]">
                Experience Solify inside a complete merchant storefront (<code className="font-mono">Acme Dev Store</code>)
                with React SDK callbacks, stock-tracked HTML buttons, reusable 1-Link URLs, and a live HMAC-SHA256
                webhook receiver.
              </p>

              <div className="space-y-2.5 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 p-4 text-xs">
                <div>
                  <div className="font-semibold text-[var(--jude-fg)]">1. React SDK (window.Solify.openCheckout)</div>
                  <div className="text-[var(--jude-fg-secondary)]">Live onSuccess, onSettled &amp; onExpired callbacks.</div>
                </div>
                <div>
                  <div className="font-semibold text-[var(--jude-fg)]">2. HTML 1-Line + Live Stock</div>
                  <div className="text-[var(--jude-fg-secondary)]">Auto-fills price &amp; soft-reserves stock for 15 minutes.</div>
                </div>
                <div>
                  <div className="font-semibold text-[var(--jude-fg)]">3. 1-Link URL &amp; HMAC Webhook Receiver</div>
                  <div className="text-[var(--jude-fg-secondary)]">Verifies X-Solify-Signature live at /demo/webhooks/solify.</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  className="flex-1"
                  onClick={() => {
                    if (soundEnabled) playJudeSound("click-crisp");
                    window.open("/demo", "_blank", "noopener,noreferrer");
                  }}
                >
                  Open Real Store Demo <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" onClick={openQuickModal}>
                  Quick Modal Test
                </Button>
              </div>
            </Card>
          </BorderBeam>
        </div>
      </div>

      {/* Interactive API Playground */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--jude-fg)]">
              <Terminal className="h-4 w-4 text-[var(--jude-primary)]" /> Interactive API Playground
            </h2>
            <p className="mt-0.5 text-xs text-[var(--jude-fg-secondary)]">
              Test live Solify REST endpoints directly from your browser — creates real sessions, reserves stock, and
              inspects JSON responses.
            </p>
          </div>
          <Badge variant="success" dot>
            Live Server
          </Badge>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {[
            ["session_adhoc", "POST Session (Unlimited)"],
            ["session_product", "POST Session (Stock)"],
            ["session_get", "GET Session"],
            ["product_create", "POST Product"],
            ["product_list", "GET Products"],
            ["product_get", "GET Product Stock"],
            ["product_restock", "PATCH Restock (+10)"],
            ["health", "GET Health"],
          ].map(([k, label]) => (
            <Button
              key={k}
              size="sm"
              variant={pgPreset === k ? "primary" : "outline"}
              onClick={() => applyPreset(k)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex gap-2">
              <select
                value={pgMethod}
                onChange={(e) => setPgMethod(e.target.value)}
                className="h-10 w-24 shrink-0 rounded-lg border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2 font-mono text-xs font-semibold text-[var(--jude-fg)]"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
              <Input value={pgPath} onChange={(e) => setPgPath(e.target.value)} className="font-mono text-xs" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--jude-fg-secondary)]">
                Header: x-api-key
              </label>
              <Input value={pgApiKey} onChange={(e) => setPgApiKey(e.target.value)} className="font-mono text-xs" />
            </div>

            {(pgMethod === "POST" || pgMethod === "PATCH" || pgMethod === "PUT") && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-[var(--jude-fg-secondary)]">JSON Request Body</label>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      try {
                        setPgBody(JSON.stringify(JSON.parse(pgBody), null, 2));
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    Format JSON
                  </Button>
                </div>
                <textarea
                  rows={7}
                  value={pgBody}
                  onChange={(e) => setPgBody(e.target.value)}
                  className="w-full rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)] p-3 font-mono text-xs text-[var(--jude-fg)] focus:border-[var(--jude-primary)] focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button onClick={sendPlaygroundRequest} disabled={pgLoading}>
                <Play className="mr-1.5 h-3.5 w-3.5" />
                {pgLoading ? "Sending..." : "Send Request"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const hasBody = pgMethod === "POST" || pgMethod === "PATCH" || pgMethod === "PUT";
                  let cmd = `curl -X ${pgMethod} ${origin}${pgPath}`;
                  if (pgApiKey.trim()) cmd += ` \\\n  -H "x-api-key: ${pgApiKey.trim()}"`;
                  if (hasBody && pgBody.trim()) {
                    cmd += ` \\\n  -H "Content-Type: application/json" \\\n  -d '${pgBody.replace(/\s+/g, " ").trim()}'`;
                  }
                  copyText("pg_curl", cmd, "cURL copied");
                }}
              >
                Copy as cURL
              </Button>
            </div>
          </div>

          <div className="flex flex-col">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
                  Response
                </span>
                {pgStatus && (
                  <Badge variant={pgStatus.ok ? "success" : "danger"} size="sm">
                    {pgStatus.code} {pgStatus.text}
                  </Badge>
                )}
                {pgStatus && <span className="font-mono text-xs text-[var(--jude-fg-muted)]">{pgStatus.ms}ms</span>}
              </div>
              <div className="flex items-center gap-2">
                {pgCheckoutUrl && (
                  <Button
                    size="sm"
                    onClick={() => window.open(pgCheckoutUrl, "_blank", "noopener,noreferrer")}
                  >
                    Open Checkout ↗
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => copyText("pg_resp", pgResp, "JSON copied")}>
                  Copy JSON
                </Button>
              </div>
            </div>
            <CustomScrollArea maxHeight={320} edgeFade>
              <pre className="min-h-[220px] rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] p-4 font-mono text-xs leading-relaxed text-[var(--jude-fg)]">
                <code>{pgResp}</code>
              </pre>
            </CustomScrollArea>
          </div>
        </div>
      </Card>

      {/* API Quick Reference Table */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-[var(--jude-border)] px-5 py-4">
          <h2 className="text-sm font-bold text-[var(--jude-fg)]">API Quick Reference</h2>
          <Badge variant="default">Base URL: /api/v1</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/60 text-[11px] uppercase tracking-wider text-[var(--jude-fg-muted)]">
              <tr>
                <th className="px-4 py-2.5">Method &amp; Endpoint</th>
                <th className="px-4 py-2.5">Auth</th>
                <th className="px-4 py-2.5">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--jude-border)]">
              {[
                ["POST", "/api/v1/checkout/sessions", "x-api-key (pk_ / sk_)", "Create 15m checkout session via { amountUsd, itemName } or { productId, quantity } + metadata."],
                ["GET", "/api/v1/checkout/sessions/:id", "Public", "Fetch live session state (open, submitted, settled, expired) and payment receipt."],
                ["GET", "/api/v1/checkout/sessions/:id/events", "Public (SSE)", "Real-time Server-Sent Events stream for instant settlement & expiry updates."],
                ["POST", "/api/v1/checkout/sessions/:id/cancel", "Public", "Cancel an unpaid open session immediately and release reserved product stock."],
                ["POST", "/api/v1/products", "x-api-key (sk_)", "Create product with optional stock (null = unlimited), sku, and maxPerOrder."],
                ["GET", "/api/v1/products/:id", "Public", "Read product details + live availableStock, reservedCount, and inStock."],
                ["PATCH", "/api/v1/products/:id", "x-api-key (sk_)", "Update price, set stock (or null), restock via stockDelta, or toggle active."],
                ["DELETE", "/api/v1/products/:id", "x-api-key (sk_)", "Remove a product from the merchant catalog."],
              ].map(([method, ep, auth, purpose]) => (
                <tr key={method + ep} className="hover:bg-[var(--jude-bg-muted)]/40">
                  <td className="whitespace-nowrap px-4 py-3 font-mono">
                    <Badge variant={method === "POST" ? "success" : "default"} size="sm" className="mr-2">
                      {method}
                    </Badge>
                    <span className="text-[var(--jude-fg)]">{ep}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[var(--jude-fg-secondary)]">{auth}</td>
                  <td className="px-4 py-3 text-[var(--jude-fg-secondary)]">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
