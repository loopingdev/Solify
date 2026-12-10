# Solify Real Storefront Demo (`demo/`)

A zero-dependency merchant storefront showing how any store integrates **Solify** to accept any token across 50+ chains and settle 100% in **Solana USDC**.

## What's Included
1. **React SDK (`window.Solify.openCheckout`)** — Uses `pk_solify_...` with live `onSuccess`, `onSettled`, `onExpired`, and `onClose` callbacks.
2. **HTML 1-Line Drop-In + Live Stock** — Zero JavaScript (`data-solify-key`, `data-solify-product="prod_solify_demo_hwkey"`, `data-quantity="1"`, `data-expires="15"`).
3. **Reusable 1-Link Payment URL** — Opens `/pay/lnk_solify_demo` (which redirects each buyer to their own unique 15-minute `/pay/lnk_solify_demo/cs_...` session URL).
4. **Live HMAC-SHA256 Webhook Receiver** — Verifies `X-Solify-Signature` and displays incoming events live in the storefront UI.

## How to Run
- **Built-in (easiest):** Just start Solify (`npm run dev`) and open **`http://localhost:4200/demo`**.
  - Built-in webhook receiver URL: `http://localhost:4200/demo/webhooks/solify`
- **Standalone server (separate origin on port 4300):**
  ```bash
  node demo/server.mjs
  ```
  Then open **`http://localhost:4300`** and use webhook URL `http://localhost:4300/webhooks/solify`.
