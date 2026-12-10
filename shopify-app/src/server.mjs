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
  const shopAdminBase = isValidShopDomain(safeShop) ? `https://${safeShop}/admin` : "https://admin.shopify.com";
  const appBridgeTags = SHOPIFY_API_KEY
    ? `<meta name="shopify-api-key" content="${SHOPIFY_API_KEY}" />\n  <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${appBridgeTags}
  <title>Solify — Pay with Any Crypto</title>
  <style>
    :root {
      --p-bg: #f1f2f4;
      --p-surface: #ffffff;
      --p-surface-sub: #f7f7f7;
      --p-border: #e3e3e3;
      --p-border-strong: #c9cccf;
      --p-text: #303030;
      --p-text-sub: #616161;
      --p-primary: #303030;
      --p-primary-hover: #1a1a1a;
      --p-success-bg: #cdfee1;
      --p-success-text: #0c5132;
      --p-info-bg: #e0f0ff;
      --p-info-text: #00527c;
      --p-warn-bg: #ffeb78;
      --p-warn-text: #5e4200;
      --solify: #00E599;
      --radius: 12px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "San Francisco", "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      background: var(--p-bg);
      color: var(--p-text);
      padding: 20px 24px 48px;
      -webkit-font-smoothing: antialiased;
    }
    .page { max-width: 960px; margin: 0 auto; }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 20px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: #09090b;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      box-shadow: 0 1px 2px rgba(0,0,0,0.12);
    }
    .title { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .subtitle { margin: 2px 0 0; font-size: 13px; color: var(--p-text-sub); }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: var(--p-success-bg);
      color: var(--p-success-text);
    }
    .badge.neutral { background: #e8e9eb; color: var(--p-text); }
    .badge.info { background: var(--p-info-bg); color: var(--p-info-text); }
    .badge.warn { background: var(--p-warn-bg); color: var(--p-warn-text); }
    .dot { width: 7px; height: 7px; border-radius: 999px; background: #00a47c; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      margin-bottom: 16px;
    }
    @media (max-width: 720px) { .kpi-grid { grid-template-columns: 1fr; } }
    .card {
      background: var(--p-surface);
      border: 1px solid var(--p-border);
      border-radius: var(--radius);
      padding: 18px 20px;
      margin-bottom: 16px;
      box-shadow: 0 1px 0 rgba(0,0,0,0.04);
    }
    .kpi-card { margin-bottom: 0; padding: 14px 18px; }
    .kpi-label { font-size: 12px; font-weight: 500; color: var(--p-text-sub); }
    .kpi-val { font-size: 22px; font-weight: 700; margin-top: 4px; letter-spacing: -0.02em; }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .card-title { margin: 0; font-size: 14.5px; font-weight: 650; }
    .card-desc { margin: 2px 0 0; font-size: 12.5px; color: var(--p-text-sub); }
    .steps { display: flex; flex-direction: column; gap: 10px; }
    .step {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--p-surface-sub);
      border: 1px solid var(--p-border);
    }
    .step-left { display: flex; align-items: flex-start; gap: 12px; min-width: 0; flex: 1; }
    .step-num {
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: var(--p-primary);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .step-title { font-size: 13.5px; font-weight: 600; }
    .step-sub { font-size: 12px; color: var(--p-text-sub); margin-top: 2px; line-height: 1.45; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 720px) { .grid-2 { grid-template-columns: 1fr; } }
    label { display: block; font-size: 12.5px; font-weight: 600; color: var(--p-text); margin: 0 0 5px; }
    .field { margin-bottom: 12px; }
    .help { font-size: 11.5px; color: var(--p-text-sub); margin-top: 4px; }
    input, select {
      width: 100%;
      height: 36px;
      background: #fff;
      border: 1px solid var(--p-border-strong);
      color: var(--p-text);
      border-radius: 8px;
      padding: 0 10px;
      font-size: 13px;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    input:focus, select:focus {
      border-color: #303030;
      box-shadow: 0 0 0 2px rgba(48,48,48,0.12);
    }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 13px;
      border-radius: 8px;
      border: 1px solid var(--p-border-strong);
      background: #fff;
      color: var(--p-text);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      white-space: nowrap;
      box-shadow: 0 1px 0 rgba(0,0,0,0.04);
    }
    .btn:hover { background: #f7f7f7; }
    .btn.primary {
      background: var(--p-primary);
      color: #fff;
      border-color: var(--p-primary);
    }
    .btn.primary:hover { background: var(--p-primary-hover); }
    .code-row {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--p-surface-sub);
      border: 1px solid var(--p-border);
      border-radius: 8px;
      padding: 6px 8px 6px 12px;
    }
    .code-row code { font-size: 12px; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th {
      text-align: left;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--p-text-sub);
      padding: 8px 10px;
      border-bottom: 1px solid var(--p-border);
      background: var(--p-surface-sub);
    }
    td { padding: 10px; border-bottom: 1px solid var(--p-border); vertical-align: middle; }
    tr:last-child td { border-bottom: 0; }
    .empty { text-align: center; padding: 26px 12px; color: var(--p-text-sub); font-size: 13px; }
    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: #1a1a1a;
      color: #fff;
      padding: 9px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.18s ease;
      z-index: 50;
    }
    .toast.show { opacity: 1; }
  </style>
</head>
<body>
  <div class="page">
    <div class="topbar">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 64 64" fill="none">
            <rect width="64" height="64" rx="16" fill="#00E599"/>
            <path d="M42.5 21.5C42.5 17.5 38.5 15.5 32 15.5C24.5 15.5 20.5 18.8 20.5 23.8C20.5 28.8 24.8 30.8 32 32C39.2 33.2 43.5 35.2 43.5 40.2C43.5 45.2 39.5 48.5 32 48.5C25.5 48.5 21.5 46.5 21.5 42.5" stroke="#04150E" stroke-width="7.5" stroke-linecap="round"/>
          </svg>
        </div>
        <div>
          <h1 class="title">Solify — Pay with Any Crypto</h1>
          <div class="subtitle">Accept any token across 50+ chains · Settle 100% in Solana USDC</div>
        </div>
      </div>
      <span class="badge" id="shopBadge"><span class="dot"></span><span id="shopBadgeText">${safeShop}</span></span>
    </div>

    <div class="kpi-grid">
      <div class="card kpi-card">
        <div class="kpi-label">Crypto Orders Synced</div>
        <div class="kpi-val" id="kpiOrders">0</div>
      </div>
      <div class="card kpi-card">
        <div class="kpi-label">Settled Solana USDC</div>
        <div class="kpi-val" id="kpiUsdc">$0.00</div>
      </div>
      <div class="card kpi-card">
        <div class="kpi-label">Default Source Chain</div>
        <div class="kpi-val" id="kpiChain">Ethereum (1)</div>
      </div>
    </div>

    <!-- 3-Step Setup Guide -->
    <div class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Quick Setup Guide</h2>
          <div class="card-desc">Follow these 3 steps to test crypto checkout on your Shopify store right away.</div>
        </div>
        <span class="badge info">Zero Code Required</span>
      </div>
      <div class="steps">
        <div class="step">
          <div class="step-left">
            <span class="step-num">1</span>
            <div>
              <div class="step-title">Make sure your store has at least 1 active product</div>
              <div class="step-sub">New Shopify development stores start empty. Add a sample $25 product (set status to <strong>Active</strong>) so you have a product page to test.</div>
            </div>
          </div>
          <a class="btn" href="${shopAdminBase}/products/new" target="_top">Add Product ↗</a>
        </div>

        <div class="step">
          <div class="step-left">
            <span class="step-num">2</span>
            <div>
              <div class="step-title">Add the "Solify Pay with Crypto" block to your theme</div>
              <div class="step-sub">In Theme Editor, open the <strong>Default product</strong> or <strong>Cart</strong> template → click <strong>Add block → Apps → Solify Pay with Crypto</strong> → click <strong>Save</strong>.</div>
            </div>
          </div>
          <a class="btn primary" href="${shopAdminBase}/themes/current/editor?template=product" target="_top">Open Theme Editor ↗</a>
        </div>

        <div class="step">
          <div class="step-left">
            <span class="step-num">3</span>
            <div>
              <div class="step-title">Connect your Solify Webhook URL for automatic Paid order sync</div>
              <div class="step-sub">Paste this URL in <strong>Solify Merchant Console → Webhooks</strong> so paid crypto orders automatically mark Shopify orders as <strong>Paid</strong>.</div>
            </div>
          </div>
          <button type="button" class="btn" id="copyWebhookBtn">Copy Webhook URL</button>
        </div>
      </div>
      <div class="code-row" style="margin-top:10px;">
        <code class="mono" id="webhookUrlText">${APP_URL}/webhooks/solify</code>
      </div>
    </div>

    <!-- Gateway Settings -->
    <div class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Solify Gateway Configuration</h2>
          <div class="card-desc">Connect your Solify store API keys (or keep the pre-filled demo keys for instant testing).</div>
        </div>
        <button type="button" class="btn primary" id="saveBtn">Save Settings</button>
      </div>

      <input type="hidden" id="shopInput" value="${safeShop}" />

      <div class="grid-2">
        <div class="field">
          <label for="solifyUrlInput">Solify Gateway URL</label>
          <input id="solifyUrlInput" class="mono" value="${DEFAULT_SOLIFY_API_URL}" />
          <div class="help">Your running Solify backend URL (e.g. http://localhost:4200 or https://solify.yourdomain.com).</div>
        </div>
        <div class="field">
          <label for="chainInput">Default Source Chain</label>
          <select id="chainInput">
            <option value="1">Ethereum Mainnet (1)</option>
            <option value="101">Solana Mainnet (101)</option>
            <option value="8453">Base (8453)</option>
            <option value="42161">Arbitrum One (42161)</option>
            <option value="137">Polygon (137)</option>
            <option value="56">BNB Smart Chain (56)</option>
            <option value="8217">Kaia (8217)</option>
          </select>
          <div class="help">Buyers can still switch to any of 50+ chains inside the modal.</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="field" style="margin-bottom:0;">
          <label for="pkInput">Solify Publishable Key</label>
          <input id="pkInput" class="mono" value="${DEFAULT_SOLIFY_PK}" placeholder="pk_solify_..." />
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="skInput">Solify Secret Key (Webhook HMAC Verification)</label>
          <div style="display:flex;gap:6px;">
            <input id="skInput" class="mono" type="password" value="${DEFAULT_SOLIFY_SK}" placeholder="sk_solify_..." />
            <button type="button" class="btn" id="toggleSkBtn" style="flex-shrink:0;">Show</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Synced Orders Table -->
    <div class="card" style="padding:0;overflow:hidden;">
      <div class="card-head" style="padding:16px 20px;margin:0;border-bottom:1px solid var(--p-border);">
        <div>
          <h2 class="card-title">Synced Shopify Crypto Orders</h2>
          <div class="card-desc">Orders created via the Solify Pay button and automatically synced via webhooks.</div>
        </div>
        <button type="button" class="btn" id="refreshBtn">Refresh</button>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Solify Session</th>
              <th>Amount (USD)</th>
              <th>Shopify Order</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="ordersBody">
            <tr><td colspan="5" class="empty">Loading orders...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const CHAIN_NAMES = {
      1: "Ethereum (1)",
      101: "Solana (101)",
      8453: "Base (8453)",
      42161: "Arbitrum (42161)",
      137: "Polygon (137)",
      56: "BNB Chain (56)",
      8217: "Kaia (8217)",
    };
    const shopEl = document.getElementById("shopInput");
    function showToast(msg) {
      const t = document.getElementById("toast");
      t.textContent = msg;
      t.classList.add("show");
      setTimeout(() => t.classList.remove("show"), 2200);
    }
    function esc(s) {
      return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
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
        const cid = Number(data.settings.defaultChainId || 1);
        document.getElementById("chainInput").value = String(cid);
        document.getElementById("kpiChain").textContent = CHAIN_NAMES[cid] || ("Chain " + cid);
        document.getElementById("shopBadgeText").textContent = shop + (data.settings.connected ? " · Connected" : " · Preview Mode");
      }
      const orders = data.orders || [];
      const settled = orders.filter((o) => o.status === "settled");
      const totalUsdc = settled.reduce((acc, o) => acc + Number(o.amountUsd || 0), 0);
      document.getElementById("kpiOrders").textContent = String(orders.length);
      document.getElementById("kpiUsdc").textContent = "$" + totalUsdc.toFixed(2);

      const tbody = document.getElementById("ordersBody");
      if (!orders.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty">No crypto orders yet. Add a product, enable the Solify Pay block in Theme Editor, and place a test order!</td></tr>';
        return;
      }
      tbody.innerHTML = orders.map((o) => {
        const badgeCls = o.status === "settled" ? "badge" : (o.status === "expired" ? "badge neutral" : "badge warn");
        const shopifyRef = o.shopifyOrderName
          ? esc(o.shopifyOrderName)
          : (o.shopifyDraftOrderId ? '<span class="mono" style="color:var(--p-text-sub)">Draft</span>' : "—");
        return '<tr>'
          + '<td><strong>' + esc(o.itemName || "Shopify Order") + '</strong></td>'
          + '<td class="mono">' + esc(o.sessionId) + '</td>'
          + '<td class="mono">$' + Number(o.amountUsd || 0).toFixed(2) + '</td>'
          + '<td>' + shopifyRef + '</td>'
          + '<td><span class="' + badgeCls + '">' + esc(String(o.status || "open").toUpperCase()) + '</span></td>'
          + '</tr>';
      }).join("");
    }
    document.getElementById("saveBtn").onclick = async () => {
      const btn = document.getElementById("saveBtn");
      btn.disabled = true;
      btn.textContent = "Saving...";
      try {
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
        showToast(res.ok ? "Settings saved" : "Failed to save settings");
        await load();
      } finally {
        btn.disabled = false;
        btn.textContent = "Save Settings";
      }
    };
    document.getElementById("refreshBtn").onclick = () => { load(); showToast("Orders refreshed"); };
    document.getElementById("copyWebhookBtn").onclick = async () => {
      await navigator.clipboard.writeText(document.getElementById("webhookUrlText").textContent.trim());
      showToast("Webhook URL copied");
    };
    document.getElementById("toggleSkBtn").onclick = () => {
      const el = document.getElementById("skInput");
      const btn = document.getElementById("toggleSkBtn");
      const show = el.type === "password";
      el.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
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
