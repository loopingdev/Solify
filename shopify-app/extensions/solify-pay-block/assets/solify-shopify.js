/**
 * Solify Shopify Storefront Bridge (Theme App Extension)
 * Calls the Shopify App Proxy (/apps/solify/create-checkout) to create a Shopify Draft Order
 * + Solify Checkout Session, then opens the auto-resizing Solify Checkout modal.
 */
(function () {
  if (window.__SOLIFY_SHOPIFY_INIT__) return;
  window.__SOLIFY_SHOPIFY_INIT__ = true;

  async function buildOrderPayload(blockEl) {
    const shop = blockEl.getAttribute("data-solify-shop") || window.Shopify?.shop || "";
    const mode = blockEl.getAttribute("data-solify-mode") || "product";
    const defaultChainId = Number(blockEl.getAttribute("data-solify-chain") || 1);

    if (mode === "cart") {
      const cartRes = await fetch("/cart.js");
      const cart = await cartRes.json();
      if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
        throw new Error("Your cart is empty.");
      }
      return {
        shop,
        defaultChainId,
        totalUsd: Number((cart.total_price / 100).toFixed(2)),
        items: cart.items.map((it) => ({
          variantId: it.variant_id,
          title: it.title,
          price: Number((it.price / 100).toFixed(2)),
          quantity: it.quantity,
        })),
      };
    }

    const variantId = blockEl.getAttribute("data-solify-variant-id");
    const title = blockEl.getAttribute("data-solify-title") || document.title;
    const priceCents = Number(blockEl.getAttribute("data-solify-price-cents") || 0);
    const qtyInput = document.querySelector('input[name="quantity"]');
    const quantity = Math.max(1, Number(qtyInput?.value || 1));
    const unitPrice = Number((priceCents / 100).toFixed(2));

    return {
      shop,
      defaultChainId,
      totalUsd: Number((unitPrice * quantity).toFixed(2)),
      items: [{ variantId, title, price: unitPrice, quantity }],
    };
  }

  function openCheckoutModal({ checkoutUrl, solifyApiUrl, defaultChainId }) {
    const existing = document.getElementById("solify-shopify-overlay");
    if (existing) existing.remove();

    const origin = new URL(solifyApiUrl || checkoutUrl).origin;
    const overlay = document.createElement("div");
    overlay.id = "solify-shopify-overlay";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:rgba(4,4,6,0.82);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;";

    const modal = document.createElement("div");
    modal.style.cssText =
      "position:relative;width:100%;max-width:1060px;height:min(92vh,760px);max-height:92vh;background:#09090b;border:1px solid #27272a;border-radius:14px;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,0.75);transition:height 0.16s ease;";

    const close = () => {
      window.removeEventListener("message", onMessage);
      overlay.remove();
    };

    const onMessage = (event) => {
      if (event.origin !== origin) return;
      if (event.data?.type === "solify:resize" && Number(event.data.height) > 200) {
        const maxPx = Math.floor(window.innerHeight * 0.92);
        modal.style.height = `${Math.min(Math.ceil(event.data.height), maxPx)}px`;
      } else if (event.data?.type === "solify:payment_settled") {
        // Clear Shopify cart after confirmed Solana USDC settlement
        fetch("/cart/clear.js", { method: "POST" }).catch(() => {});
      }
    };
    window.addEventListener("message", onMessage);

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "✕";
    closeBtn.setAttribute("aria-label", "Close Solify Checkout");
    closeBtn.style.cssText =
      "position:absolute;top:12px;right:14px;z-index:10;background:#18181b;color:#fafafa;border:1px solid #3f3f46;border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:13px;";
    closeBtn.onclick = close;

    const query = new URLSearchParams({ embed: "1" });
    if (defaultChainId) query.set("chain", String(defaultChainId));

    const iframe = document.createElement("iframe");
    iframe.src = `${checkoutUrl}?${query.toString()}`;
    iframe.setAttribute("scrolling", "no");
    iframe.style.cssText = "width:100%;height:100%;border:0;display:block;overflow:hidden;background:#09090b;";

    modal.appendChild(closeBtn);
    modal.appendChild(iframe);
    overlay.appendChild(modal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    document.body.appendChild(overlay);
  }

  document.addEventListener("click", async (e) => {
    const btn = e.target && e.target.closest ? e.target.closest(".solify-shopify-pay-btn") : null;
    if (!btn) return;
    const blockEl = btn.closest(".solify-shopify-block");
    if (!blockEl) return;

    const origLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Opening Solify Checkout...";

    try {
      const payload = await buildOrderPayload(blockEl);
      const res = await fetch("/apps/solify/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Unable to create Solify checkout session.");
      }
      openCheckoutModal(data);
    } catch (err) {
      alert(`Solify Checkout Error: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origLabel;
    }
  });
})();
