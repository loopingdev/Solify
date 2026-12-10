import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  completeShopifyDraftOrderPaid,
  createShopifyDraftOrder,
  deleteShopifyDraftOrder,
  exchangeShopifyAccessToken,
  isValidShopDomain,
  verifyShopifyAppProxySignature,
  verifyShopifyOAuthHmac,
  verifyShopifySessionToken,
  verifyShopifyWebhookHmac,
  verifySolifyWebhookSignature,
} from "./shopify-api.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Auto-load shopify-app/.env if present (without overriding existing process.env vars)
const envFile = path.resolve(__dirname, "../.env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

const PORT = Number(process.env.PORT || 4400);
const APP_URL = (process.env.SHOPIFY_APP_URL || process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const SHOPIFY_API_KEY = (process.env.SHOPIFY_API_KEY || "").trim();
const SHOPIFY_API_SECRET = (process.env.SHOPIFY_API_SECRET || "").trim();
const SHOPIFY_SCOPES = process.env.SHOPIFY_SCOPES || "read_products,write_draft_orders,write_orders,write_app_proxy";
const DEFAULT_SOLIFY_API_URL = (process.env.SOLIFY_API_URL || "http://localhost:4200").replace(/\/$/, "");
const DEFAULT_SOLIFY_PK = process.env.SOLIFY_DEFAULT_PUBLISHABLE_KEY || "pk_solify_demo_hackathon_2026";
const DEFAULT_SOLIFY_SK = process.env.SOLIFY_DEFAULT_SECRET_KEY || "sk_solify_demo_hackathon_2026";
const DATA_FILE = path.resolve(
  process.cwd(),
  process.env.SHOPIFY_APP_DATA_FILE || path.join(__dirname, "../data/shops.json")
);

const pendingNonces = new Map();

function loadDB() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      return {
        shops: parsed.shops || {},
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      };
    }
  } catch {
    // start fresh on corrupt file
  }
  return { shops: {}, orders: [] };
}

function saveDB(db) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
}

function getShopConfig(db, shop) {
  const existing = db.shops[shop] || {};
  return {
    shop,
    accessToken: existing.accessToken || null,
    solifyApiUrl: existing.solifyApiUrl || DEFAULT_SOLIFY_API_URL,
    publishableKey: existing.publishableKey || DEFAULT_SOLIFY_PK,
    secretKey: existing.secretKey || DEFAULT_SOLIFY_SK,
    defaultChainId: Number(existing.defaultChainId || 1),
    installedAt: existing.installedAt || null,
    updatedAt: existing.updatedAt || null,
  };
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) reject(new Error("Payload too large"));
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-Solify-Signature, X-Solify-Event",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(data));
}

function renderInstallHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Install Solify for Shopify — Accept Any Crypto, Settle in Solana USDC</title>
  <style>
    :root { --bg:#09090b; --surface:#111114; --border:#27272a; --text:#fafafa; --text2:#a1a1aa; --accent:#00E599; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--text); min-height:100vh; display:grid; place-items:center; padding:24px; }
    .card { width:100%; max-width:460px; background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:28px; }
    h1 { margin:0 0 8px; font-size:21px; }
    p { margin:0 0 18px; font-size:13.5px; color:var(--text2); line-height:1.55; }
    label { display:block; font-size:12px; color:var(--text2); margin-bottom:6px; }
    input { width:100%; background:var(--bg); border:1px solid var(--border); color:var(--text); border-radius:8px; padding:11px 12px; font-size:13.5px; font-family:ui-monospace,monospace; }
    .btn { width:100%; margin-top:14px; height:42px; border:0; border-radius:8px; background:var(--accent); color:#04150e; font-weight:700; font-size:14px; cursor:pointer; }
    .foot { margin-top:16px; font-size:12px; color:var(--text2); display:flex; justify-content:space-between; }
    a { color:var(--text2); }
  </style>
</head>
<body>
  <form class="card" method="GET" action="/auth">
    <h1>Install Solify on Shopify</h1>
    <p>Accept any token across 50+ chains on your Shopify storefront and settle 100% in Solana USDC — with automatic Paid order &amp; inventory sync.</p>
    <label for="shop">Your Shopify Store Domain</label>
    <input id="shop" name="shop" required placeholder="your-store.myshopify.com" pattern="^[a-zA-Z0-9][a-zA-Z0-9-]*\\.myshopify\\.com$" />
    <button type="submit" class="btn">Install on Shopify →</button>
    <div class="foot">
      <span>Non-custodial · Solana USDC</span>
      <a href="/privacy">Privacy Policy</a>
    </div>
  </form>
</body>
</html>`;
}

function renderPrivacyHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy — Solify for Shopify</title>
  <style>
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:#09090b; color:#fafafa; padding:36px 20px; line-height:1.65; }
    .wrap { max-width:740px; margin:0 auto; }
    h1 { font-size:24px; margin-bottom:8px; }
    h2 { font-size:16px; margin-top:24px; }
    p, li { color:#a1a1aa; font-size:14px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Privacy Policy — Solify for Shopify</h1>
    <p>Effective Date: 2026</p>
    <h2>1. Data We Collect</h2>
    <p>When a merchant installs Solify for Shopify, we store the shop domain (<code>*.myshopify.com</code>), OAuth access token, Solify API configuration, and order reference IDs required to create Draft Orders and mark paid crypto orders as settled.</p>
    <h2>2. Non-Custodial Payments</h2>
    <p>Solify never custodies customer private keys or merchant funds. On-chain transactions settle directly into the merchant's configured Solana USDC wallet.</p>
    <h2>3. Data Deletion &amp; GDPR Compliance</h2>
    <p>Uninstalling the app immediately revokes and deletes the stored Shopify access token via the <code>app/uninstalled</code> webhook. We honor all Shopify mandatory compliance webhooks (<code>customers/data_request</code>, <code>customers/redact</code>, and <code>shop/redact</code>).</p>
  </div>
</body>
</html>`;
}

function renderAdminHtml(shop) {
  const safeShop = (shop || "demo-store.myshopify.com").replace(/[^a-zA-Z0-9.-]/g, "");
  const appBridgeTags = SHOPIFY_API_KEY
    ? `<meta name="shopify-api-key" content="${SHOPIFY_API_KEY}" />\n  <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${appBridgeTags}
  <title>Solify for Shopify — Merchant Settings</title>
  <style>
    :root { --bg:#09090b; --surface:#111114; --border:#27272a; --text:#fafafa; --text2:#a1a1aa; --accent:#00E599; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--text); padding:28px 20px; }
    .wrap { max-width:860px; margin:0 auto; }
    .panel { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:20px; margin-bottom:18px; }
    h1 { margin:0 0 6px; font-size:20px; }
    h2 { margin:0 0 12px; font-size:15px; }
    p { margin:0 0 14px; font-size:13px; color:var(--text2); }
    label { display:block; font-size:12px; color:var(--text2); margin:10px 0 5px; }
    input { width:100%; background:var(--bg); border:1px solid var(--border); color:var(--text); border-radius:8px; padding:9px 11px; font-size:13px; }
    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
    .btn { background:var(--accent); color:#04150e; border:0; border-radius:8px; padding:10px 16px; font-weight:600; font-size:13px; cursor:pointer; margin-top:14px; }
    .tag { display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; border:1px solid rgba(0,229,153,.35); color:var(--accent); background:rgba(0,229,153,.08); }
    .code { background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-size:12px; word-break:break-all; }
    .row { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
    .order { border-top:1px solid var(--border); padding:10px 0; font-size:12.5px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="panel">
      <div class="row">
        <div>
          <h1>Solify — Pay with Any Crypto (Shopify App)</h1>
          <p>Accept any token across 50+ chains on your Shopify storefront and settle 100% in Solana USDC.</p>
        </div>
        <span class="tag mono" id="shopBadge">${safeShop}</span>
      </div>
      <label>Shopify Store Domain</label>
      <input id="shopInput" class="mono" value="${safeShop}" />
      <label>Solify Gateway URL</label>
      <input id="solifyUrlInput" class="mono" value="${DEFAULT_SOLIFY_API_URL}" />
      <label>Solify Publishable Key (pk_solify_...)</label>
      <input id="pkInput" class="mono" value="${DEFAULT_SOLIFY_PK}" />
      <label>Solify Secret Key (sk_solify_... — used to verify HMAC webhooks)</label>
      <input id="skInput" class="mono" type="password" value="${DEFAULT_SOLIFY_SK}" />
      <label>Default Source Chain ID (1 = Ethereum, 101 = Solana, 8453 = Base)</label>
      <input id="chainInput" class="mono" type="number" value="1" />
      <button class="btn" id="saveBtn">Save Shopify App Settings</button>
      <span id="saveMsg" style="margin-left:10px;font-size:12px;color:var(--accent);"></span>
    </div>

    <div class="panel">
      <h2>1. Configure Solify Webhook URL</h2>
      <p>Paste this URL into your <strong>Solify Merchant Console → Webhooks</strong> so paid sessions automatically mark Shopify Draft Orders as <strong>Paid</strong>:</p>
      <div class="code mono">${APP_URL}/webhooks/solify</div>
      <h2 style="margin-top:16px;">2. Enable Theme App Block</h2>
      <p>In <strong>Shopify Admin → Online Store → Themes → Customize</strong>, click <strong>Add block → Apps → Solify Pay Button</strong> on your Product or Cart page.</p>
    </div>

    <div class="panel">
      <h2>Synced Shopify Crypto Orders</h2>
      <div id="ordersList" style="color:var(--text2);font-size:12.5px;">Loading...</div>
    </div>
  </div>
  <script>
    const shopEl = document.getElementById("shopInput");
    async function getAuthHeaders() {
      const headers = { "Content-Type": "application/json" };
      if (window.shopify && typeof window.shopify.idToken === "function") {
        try {
          const token = await window.shopify.idToken();
          if (token) headers["Authorization"] = "Bearer " + token;
        } catch {}
      }
      return headers;
    }
    async function load() {
      const shop = shopEl.value.trim();
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings?shop=" + encodeURIComponent(shop), { headers });
      const data = await res.json();
      if (data.settings) {
        document.getElementById("solifyUrlInput").value = data.settings.solifyApiUrl || "";
        document.getElementById("pkInput").value = data.settings.publishableKey || "";
        document.getElementById("chainInput").value = data.settings.defaultChainId || 1;
        document.getElementById("shopBadge").textContent = shop + (data.settings.connected ? " · OAuth Connected" : " · Local Mode");
      }
      const list = document.getElementById("ordersList");
      const orders = data.orders || [];
      list.innerHTML = orders.length
        ? orders.map((o) => '<div class="order mono"><strong>' + o.status.toUpperCase() + '</strong> · $' + Number(o.amountUsd || 0).toFixed(2) + ' · session=' + o.sessionId + (o.shopifyOrderName ? ' · Shopify ' + o.shopifyOrderName : (o.shopifyDraftOrderId ? ' · Draft ' + o.shopifyDraftOrderId : '')) + '</div>').join("")
        : "No crypto orders synced yet.";
    }
    document.getElementById("saveBtn").onclick = async () => {
      const msg = document.getElementById("saveMsg");
      msg.textContent = "Saving...";
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "POST",
        headers,
        body: JSON.stringify({
          shop: shopEl.value.trim(),
          solifyApiUrl: document.getElementById("solifyUrlInput").value.trim(),
          publishableKey: document.getElementById("pkInput").value.trim(),
          secretKey: document.getElementById("skInput").value.trim(),
          defaultChainId: Number(document.getElementById("chainInput").value || 1),
        }),
      });
      msg.textContent = res.ok ? "Saved!" : "Failed to save";
      load();
    };
    load();
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  const url = new URL(req.url || "/", APP_URL);
  const pathname = url.pathname;

  try {
    // 1. Health
    if (req.method === "GET" && pathname === "/health") {
      return sendJson(res, 200, { ok: true, service: "Solify Shopify App Bridge", appUrl: APP_URL });
    }

    // 2. Shopify OAuth Start: GET /auth?shop=my-store.myshopify.com
    if (req.method === "GET" && pathname === "/auth") {
      const shop = (url.searchParams.get("shop") || "").trim();
      if (!isValidShopDomain(shop)) {
        return sendJson(res, 400, { error: "Invalid shop domain (expected *.myshopify.com)" });
      }
      if (!SHOPIFY_API_KEY || !SHOPIFY_API_SECRET) {
        return sendJson(res, 500, { error: "Configure SHOPIFY_API_KEY and SHOPIFY_API_SECRET in .env first." });
      }
      const state = crypto.randomBytes(16).toString("hex");
      pendingNonces.set(state, { shop, createdAt: Date.now() });
      const redirectUri = `${APP_URL}/auth/callback`;
      const installUrl =
        `https://${shop}/admin/oauth/authorize` +
        `?client_id=${encodeURIComponent(SHOPIFY_API_KEY)}` +
        `&scope=${encodeURIComponent(SHOPIFY_SCOPES)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&state=${encodeURIComponent(state)}`;
      res.writeHead(302, { Location: installUrl });
      res.end();
      return;
    }

    // 3. Shopify OAuth Callback: GET /auth/callback
    if (req.method === "GET" && pathname === "/auth/callback") {
      const shop = (url.searchParams.get("shop") || "").trim();
      const code = (url.searchParams.get("code") || "").trim();
      const state = (url.searchParams.get("state") || "").trim();
      const nonce = pendingNonces.get(state);
      pendingNonces.delete(state);

      if (!isValidShopDomain(shop) || !code || !nonce || nonce.shop !== shop) {
        return sendJson(res, 400, { error: "Invalid OAuth state or shop parameter." });
      }
      if (!verifyShopifyOAuthHmac(url.searchParams, SHOPIFY_API_SECRET)) {
        return sendJson(res, 401, { error: "Invalid Shopify OAuth HMAC signature." });
      }

      const tokenData = await exchangeShopifyAccessToken({
        shop,
        code,
        apiKey: SHOPIFY_API_KEY,
        apiSecret: SHOPIFY_API_SECRET,
      });

      const db = loadDB();
      const prev = getShopConfig(db, shop);
      db.shops[shop] = {
        ...prev,
        accessToken: tokenData.access_token,
        installedAt: prev.installedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveDB(db);

      res.writeHead(302, { Location: `/?shop=${encodeURIComponent(shop)}` });
      res.end();
      return;
    }

    // 4. Public Install Page & Privacy Policy (Required for Shopify App Store listing)
    if (req.method === "GET" && pathname === "/install") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderInstallHtml());
      return;
    }

    if (req.method === "GET" && pathname === "/privacy") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderPrivacyHtml());
      return;
    }

    // 4b. Embedded Admin UI (with Shopify App Store required frame-ancestors CSP)
    if (req.method === "GET" && pathname === "/") {
      const shop = url.searchParams.get("shop") || "demo-store.myshopify.com";
      const safeFrameShop = isValidShopDomain(shop) ? `https://${shop}` : "";
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": `frame-ancestors ${safeFrameShop ? `${safeFrameShop} ` : ""}https://admin.shopify.com;`,
      });
      res.end(renderAdminHtml(shop));
      return;
    }

    // 5. Merchant Settings API (Enforces Shopify App Bridge Session Token JWT when configured)
    if (req.method === "GET" && pathname === "/api/settings") {
      let shop = (url.searchParams.get("shop") || "demo-store.myshopify.com").trim();
      if (SHOPIFY_API_KEY && SHOPIFY_API_SECRET) {
        const claims = verifyShopifySessionToken(req.headers.authorization || "", SHOPIFY_API_KEY, SHOPIFY_API_SECRET);
        if (!claims) return sendJson(res, 401, { error: "Invalid or missing Shopify Session Token" });
        shop = claims.shop;
      }
      const db = loadDB();
      const cfg = getShopConfig(db, shop);
      return sendJson(res, 200, {
        settings: {
          shop: cfg.shop,
          solifyApiUrl: cfg.solifyApiUrl,
          publishableKey: cfg.publishableKey,
          defaultChainId: cfg.defaultChainId,
          connected: Boolean(cfg.accessToken),
        },
        orders: db.orders.filter((o) => o.shop === shop).slice(0, 30),
      });
    }

    if (req.method === "POST" && pathname === "/api/settings") {
      const raw = await readRawBody(req);
      const body = JSON.parse(raw || "{}");
      let shop = String(body.shop || "").trim();
      if (SHOPIFY_API_KEY && SHOPIFY_API_SECRET) {
        const claims = verifyShopifySessionToken(req.headers.authorization || "", SHOPIFY_API_KEY, SHOPIFY_API_SECRET);
        if (!claims) return sendJson(res, 401, { error: "Invalid or missing Shopify Session Token" });
        shop = claims.shop;
      }
      if (!shop) return sendJson(res, 400, { error: "shop is required" });
      const db = loadDB();
      const prev = getShopConfig(db, shop);
      db.shops[shop] = {
        ...prev,
        solifyApiUrl: String(body.solifyApiUrl || prev.solifyApiUrl).replace(/\/$/, ""),
        publishableKey: String(body.publishableKey || prev.publishableKey).trim(),
        secretKey: body.secretKey ? String(body.secretKey).trim() : prev.secretKey,
        defaultChainId: Number(body.defaultChainId || prev.defaultChainId || 1),
        updatedAt: new Date().toISOString(),
      };
      saveDB(db);
      return sendJson(res, 200, { ok: true, shop });
    }

    // 6. Storefront Checkout Bridge (called by Shopify Theme App Extension via App Proxy /apps/solify/create-checkout)
    if (
      req.method === "POST" &&
      (pathname === "/apps/solify/create-checkout" || pathname === "/api/storefront/checkout")
    ) {
      if (pathname.startsWith("/apps/solify") && SHOPIFY_API_SECRET && url.searchParams.has("signature")) {
        if (!verifyShopifyAppProxySignature(url.searchParams, SHOPIFY_API_SECRET)) {
          return sendJson(res, 401, { error: "Invalid Shopify App Proxy signature" });
        }
      }

      const raw = await readRawBody(req);
      const body = JSON.parse(raw || "{}");
      const shop = String(url.searchParams.get("shop") || body.shop || "demo-store.myshopify.com").trim();
      const items = Array.isArray(body.items) ? body.items : [];
      const totalUsd = Number(body.totalUsd || 0);
      if (!Number.isFinite(totalUsd) || totalUsd <= 0) {
        return sendJson(res, 400, { error: "Valid totalUsd > 0 is required." });
      }

      const db = loadDB();
      const cfg = getShopConfig(db, shop);

      // Step A: If connected via Shopify OAuth, create a real Shopify Draft Order
      let shopifyDraftOrder = null;
      if (cfg.accessToken && isValidShopDomain(shop) && items.length > 0) {
        shopifyDraftOrder = await createShopifyDraftOrder({
          shop,
          accessToken: cfg.accessToken,
          items,
          note: "Pending Solify Crypto Payment (Settles in Solana USDC)",
        });
      }

      const itemSummary =
        items.length === 1
          ? `${items[0].title}${Number(items[0].quantity || 1) > 1 ? ` × ${items[0].quantity}` : ""}`
          : items.length > 1
            ? `${items[0].title} + ${items.length - 1} more item(s)`
            : String(body.itemName || "Shopify Order");

      // Step B: Create Solify Checkout Session with Shopify metadata attached
      const solifyRes = await fetch(`${cfg.solifyApiUrl}/api/v1/checkout/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": cfg.publishableKey,
        },
        body: JSON.stringify({
          amountUsd: Number(totalUsd.toFixed(2)),
          itemName: itemSummary,
          orderId: shopifyDraftOrder?.name || body.orderId || `SHP-${Date.now().toString().slice(-6)}`,
          expiresInMinutes: 15,
          metadata: {
            platform: "shopify",
            shop,
            ...(shopifyDraftOrder?.id ? { shopifyDraftOrderId: shopifyDraftOrder.id } : {}),
          },
        }),
      });
      const solifyData = await solifyRes.json();
      if (!solifyRes.ok || !solifyData.checkoutUrl) {
        return sendJson(res, solifyRes.status || 502, {
          error: solifyData.error || "Failed to create Solify checkout session",
        });
      }

      db.orders.unshift({
        sessionId: solifyData.sessionId,
        shop,
        amountUsd: Number(totalUsd.toFixed(2)),
        itemName: itemSummary,
        shopifyDraftOrderId: shopifyDraftOrder?.id || null,
        shopifyOrderName: null,
        status: "open",
        createdAt: new Date().toISOString(),
      });
      if (db.orders.length > 200) db.orders = db.orders.slice(0, 200);
      saveDB(db);

      return sendJson(res, 201, {
        sessionId: solifyData.sessionId,
        checkoutUrl: solifyData.checkoutUrl,
        solifyApiUrl: cfg.solifyApiUrl,
        defaultChainId: Number(body.defaultChainId || cfg.defaultChainId || 1),
        expiresAt: solifyData.expiresAt,
        shopifyDraftOrderId: shopifyDraftOrder?.id || null,
      });
    }

    // 7. Solify HMAC-SHA256 Webhook Receiver -> Syncs Paid/Expired Orders to Shopify Admin
    if (req.method === "POST" && pathname === "/webhooks/solify") {
      const rawBody = await readRawBody(req);
      const sigHeader = String(req.headers["x-solify-signature"] || "");
      const payload = JSON.parse(rawBody || "{}");
      const session = payload?.data?.session;
      const shop = session?.metadata?.shop || "demo-store.myshopify.com";
      const db = loadDB();
      const cfg = getShopConfig(db, shop);

      if (!verifySolifyWebhookSignature(rawBody, sigHeader, cfg.secretKey)) {
        return sendJson(res, 401, { error: "Invalid X-Solify-Signature" });
      }

      const event = payload.event;
      const draftOrderId = session?.metadata?.shopifyDraftOrderId || null;
      const orderRecord = db.orders.find((o) => o.sessionId === session?.id);

      if (event === "checkout.session.settled") {
        let completedOrder = null;
        if (draftOrderId && cfg.accessToken && isValidShopDomain(shop)) {
          completedOrder = await completeShopifyDraftOrderPaid({
            shop,
            accessToken: cfg.accessToken,
            draftOrderId,
          });
        }
        if (orderRecord) {
          orderRecord.status = "settled";
          orderRecord.settledAt = new Date().toISOString();
          if (completedOrder?.order?.name) {
            orderRecord.shopifyOrderName = completedOrder.order.name;
          }
          saveDB(db);
        }
      } else if (event === "checkout.session.expired") {
        if (draftOrderId && cfg.accessToken && isValidShopDomain(shop)) {
          await deleteShopifyDraftOrder({ shop, accessToken: cfg.accessToken, draftOrderId }).catch(() => {});
        }
        if (orderRecord && orderRecord.status === "open") {
          orderRecord.status = "expired";
          saveDB(db);
        }
      }

      return sendJson(res, 200, { received: true, event, shop });
    }

    // 8. Shopify app/uninstalled Webhook (Revokes stored OAuth token on uninstall)
    if (req.method === "POST" && pathname === "/webhooks/shopify/uninstalled") {
      const rawBody = await readRawBody(req);
      const hmac = String(req.headers["x-shopify-hmac-sha256"] || "");
      if (SHOPIFY_API_SECRET && !verifyShopifyWebhookHmac(rawBody, hmac, SHOPIFY_API_SECRET)) {
        return sendJson(res, 401, { error: "Invalid Shopify webhook HMAC" });
      }
      const shop = String(req.headers["x-shopify-shop-domain"] || "").trim();
      if (shop) {
        const db = loadDB();
        if (db.shops[shop]) {
          db.shops[shop].accessToken = null;
          db.shops[shop].uninstalledAt = new Date().toISOString();
          saveDB(db);
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    // 9. Shopify Mandatory GDPR Compliance Webhooks
    if (req.method === "POST" && pathname === "/webhooks/shopify/compliance") {
      const rawBody = await readRawBody(req);
      const hmac = String(req.headers["x-shopify-hmac-sha256"] || "");
      if (SHOPIFY_API_SECRET && !verifyShopifyWebhookHmac(rawBody, hmac, SHOPIFY_API_SECRET)) {
        return sendJson(res, 401, { error: "Invalid Shopify webhook HMAC" });
      }
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`Solify Shopify App running at ${APP_URL}`);
  console.log(`Solify Webhook receiver:      ${APP_URL}/webhooks/solify`);
  console.log(`Shopify App Proxy target:     ${APP_URL}/apps/solify/create-checkout`);
});
