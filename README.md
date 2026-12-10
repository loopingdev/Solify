# Solify

> **Accept Any Token Across 50+ Chains. Settle in Solana USDC.**
> Built for the **CoinGecko Long Tail Hackathon** — powered by **CoinGecko API** (Onchain & Price Data) and **[`@zipzap-protocol/sdk`](https://github.com/ZipZap-Protocol/zipzap-sdk)** by **[@ZipZap-Protocol](https://github.com/ZipZap-Protocol)**.

---

## Why Solify?

Token holders sit on billions in value across Solana memecoins, Base/Arbitrum/Kaia/Avalanche ecosystem tokens, and emerging L2s — but merchants only want **one clean, stable settlement asset: USDC on Solana**.

**Solify** is a Stripe-simple merchant gateway that lets **any store** integrate crypto checkout in 10 seconds using an API key or 1-line `<script>` tag:

1. **Merchant sets a Solana USDC wallet** (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) and receives `pk_solify_...` / `sk_solify_...` API keys.
2. **Buyer picks any of 50+ verified mainnets** and pays with **any token** — including live **CoinGecko Trending** or any pasted contract address.
3. **CoinGecko API powers all token intelligence:** live USD pricing, 24h change, DEX pool liquidity (`reserve_in_usd`), 24h volume, verified logos, and thin-liquidity safety warnings.
4. **[`@zipzap-protocol/sdk`](https://www.npmjs.com/package/@zipzap-protocol/sdk) (by [@ZipZap-Protocol](https://github.com/ZipZap-Protocol)) handles universal routing to Solana USDC:**
   - **Direct Solana USDC** -> SPL transfer
   - **Solana SPL -> USDC** -> Atomic Jupiter SVM swap
   - **Cross-Chain Direct -> Solana USDC** -> LI.FI / Relay / deBridge DLN
   - **Non-Bridgeable Token -> Same-Chain Pre-Swap -> Bridge to Solana USDC** (via `ZipZapRouter` on core chains OR same-chain LI.FI/Relay swap on any of the 50+ mainnets)
   - **Isolated Chain -> Multi-Hop Cross-Chain Bridge** (`Source -> Arbitrum/Base USDC -> Solana USDC`)

---

## 1-Line Store Integration

Drop this into **any** storefront (Shopify, WooCommerce, Webflow, React, or plain HTML):

```html
<script src="http://localhost:4200/embed.js"></script>
<button
  data-solify-key="pk_solify_demo_hackathon_2026"
  data-amount="25"
  data-item="Solana Merch Pack"
>
  Pay with Any Crypto (Settles in Solana USDC)
</button>
```

Or create hosted checkout links via REST API:

```bash
curl -X POST http://localhost:4200/api/v1/checkout/sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk_solify_demo_hackathon_2026" \
  -d '{"amountUsd": 49, "itemName": "Pro License", "orderId": "ORD-101"}'
```

### Optional Products & Stock Inventory API

Merchants with limited-stock items can optionally track inventory directly in Solify (omit `stock` or set `stock: null` for unlimited items):

```bash
# 1. Create a stock-tracked product (stock: null = unlimited)
curl -X POST http://localhost:4200/api/v1/products \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk_solify_demo_hackathon_2026" \
  -d '{"name": "Limited Hardware Key", "amountUsd": 45, "stock": 25, "sku": "HW-01", "maxPerOrder": 5}'

# 2. Create a checkout session bound to productId (soft-reserves stock for 15m; returns 409 if sold out)
curl -X POST http://localhost:4200/api/v1/checkout/sessions \
  -H "Content-Type: application/json" \
  -H "x-api-key: pk_solify_demo_hackathon_2026" \
  -d '{"productId": "prod_...", "quantity": 1, "metadata": {"cartId": "c_123"}}'
```

Or use the drop-in HTML button with `data-solify-product="prod_..."` (`data-amount` is auto-filled from the product). Open sessions reserve stock for 15 minutes, increment `soldCount` on `checkout.session.settled`, auto-release on `checkout.session.expired`, and emit `product.stock_updated` / `product.out_of_stock` signed webhooks.

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:4200` (or `http://localhost:4200/demo` for the full sample merchant storefront).

### CoinGecko API Configuration
Solify works out-of-the-box in `keyless` mode (CoinGecko Public + GeckoTerminal Onchain API) and supports Demo/Pro keys in `.env`:
```env
COINGECKO_PLAN=demo   # keyless | demo | pro
COINGECKO_API_KEY=CG-...
```

## Attribution

- **Token & Market Data:** Price, market, and token metadata are **powered by [CoinGecko API](https://www.coingecko.com/en/api?utm_source=solify&utm_medium=referral)**, and on-chain DEX pool liquidity & trending token data are provided via **[GeckoTerminal](https://www.geckoterminal.com/?utm_source=solify&utm_medium=referral)** in accordance with the [CoinGecko Attribution Guide](https://brand.coingecko.com/resources/attribution-guide).
- **Universal Multi-Chain Routing SDK:** Cross-chain bridging & same-chain DEX aggregation are powered by **[`@zipzap-protocol/sdk`](https://github.com/ZipZap-Protocol/zipzap-sdk)** ([npm](https://www.npmjs.com/package/@zipzap-protocol/sdk)) built by **[@ZipZap-Protocol](https://github.com/ZipZap-Protocol)**.

## License

MIT
