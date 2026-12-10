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

## Deploying to Any Shopify Store (Shopify Partners + CLI)
1. Create a free app in [Shopify Partners](https://partners.shopify.com) → copy **Client ID** and **Client Secret** into `.env` and `shopify.app.toml`.
2. Host `shopify-app/` on any HTTPS URL (Cloudflare Tunnel, Railway, Render, Fly.io, or Vercel) and set `application_url`, `redirect_urls`, and `[app_proxy].url` in `shopify.app.toml`.
3. Push the Theme App Extension via Shopify CLI:
   ```bash
   npx @shopify/cli app deploy
   ```
4. Install the app on any Shopify store (`https://your-app-domain/auth?shop=your-store.myshopify.com`).
5. In **Solify Merchant Console → Webhooks**, set the store's Webhook URL to `https://your-app-domain/webhooks/solify`.
6. In **Shopify Admin → Online Store → Themes → Customize**, add the **Solify Pay with Crypto** App Block to your Product or Cart page.
