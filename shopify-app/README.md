# Solify for Shopify (`shopify-app/`)

A ready-to-deploy **Shopify App + Theme App Extension** that lets **any Shopify store** accept any token across 50+ chains and settle 100% in **Solana USDC** — with zero code and automatic Shopify Order & Inventory sync.

## Architecture
1. **Shopify Theme App Extension (`extensions/solify-pay-block/`)**
   - Drag-and-drop **Solify Pay with Crypto** block in Shopify's Theme Editor for **Product** and **Cart** pages.
   - Automatically reads live Shopify product price/quantity or full `/cart.js` line items.
2. **App Proxy Checkout Bridge (`POST /apps/solify/create-checkout`)**
   - Creates a pending **Shopify Draft Order** via Shopify Admin GraphQL (`draftOrderCreate`).
   - Creates a 15-minute **Solify Checkout Session** with `metadata: { platform: "shopify", shop, shopifyDraftOrderId }`.
   - Opens the auto-resizing Solify Checkout modal directly over the Shopify storefront.
3. **HMAC-SHA256 Webhook Order Sync (`POST /webhooks/solify`)**
   - Verifies `X-Solify-Signature` from Solify.
   - On `checkout.session.settled` → calls `draftOrderComplete(paymentPending: false)` so the order appears as **PAID** in **Shopify Admin → Orders** and Shopify automatically decrements inventory.
   - On `checkout.session.expired` → deletes the abandoned Shopify Draft Order.

---

## Local Testing (Zero Dependencies)
1. Start the main Solify gateway on port `4200` (`npm run dev` in the repo root).
2. Start the Shopify App bridge on port `4400`:
   ```bash
   cd shopify-app
   cp .env.example .env
   npm start
   ```
3. Open **http://localhost:4400** to configure your Solify API keys and inspect synced orders.

---

## Publishing to the Shopify App Store (Public App List)
Everything required by Shopify's automated App Store submission checks is built in:
- **Shopify App Bridge (`app-bridge.js`) + HS256 Session Token JWT verification** on `/api/settings`
- **`Content-Security-Policy: frame-ancestors`** header on the embedded Admin route
- **`app/uninstalled` webhook** (`/webhooks/shopify/uninstalled`) + **Mandatory GDPR Compliance webhooks** (`/webhooks/shopify/compliance`)
- **Public Install Page** (`/install`) & **Privacy Policy Page** (`/privacy`)
- **1-Click Container Deploy** via [`Dockerfile`](Dockerfile) or [`render.yaml`](render.yaml)

### Steps to List Publicly on Shopify App Store
1. Create an app in [Shopify Partners](https://partners.shopify.com) → copy **Client ID** and **Client Secret** into `.env` and `shopify.app.toml`.
2. Deploy `shopify-app/` to any public HTTPS host (Render, Railway, or Fly.io using the included `Dockerfile`) and set `APP_URL`, `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, and `SOLIFY_API_URL`.
3. Update `client_id`, `application_url`, `redirect_urls`, and `[app_proxy].url` in `shopify.app.toml`, then deploy the Theme App Extension:
   ```bash
   npx @shopify/cli app deploy
   ```
4. In **Shopify Partners → Apps → Solify → Distribution**, select **Shopify App Store (Public)**, add your Privacy Policy URL (`https://your-app-domain/privacy`), screenshots, and click **Submit for review**.
5. Once approved, any Shopify merchant can find **Solify** in the Shopify App Store and click **Install** right away (or install immediately via `https://your-app-domain/install`).
