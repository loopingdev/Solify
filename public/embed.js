/**
 * Solify Checkout JS Library & 1-Line Drop-In Widget
 *
 * 1) Zero-code HTML button (ad-hoc OR stock-tracked product):
 *    <script src="http://localhost:4200/embed.js"></script>
 *    <button data-solify-key="pk_solify_..." data-amount="25" data-item="Pro Plan" data-chain="1" data-expires="15">
 *      Pay with Any Crypto
 *    </button>
 *    <!-- Or stock-tracked product (auto-fills price & reserves stock for 15m): -->
 *    <button data-solify-key="pk_solify_..." data-solify-product="prod_..." data-quantity="1">
 *      Buy Limited Drop
 *    </button>
 *
 * 2) JavaScript / React / Next.js SDK:
 *    window.Solify.openCheckout({
 *      apiKey: "pk_solify_...",
 *      productId: "prod_...",   // Optional: stock-tracked product (or pass amountUsd + itemName)
 *      quantity: 1,             // Optional: defaults to 1
 *      amountUsd: 49,           // Required if productId is not provided
 *      itemName: "Pro Plan",
 *      metadata: { sku: "PRO-1" }, // Optional key-value pairs echoed in webhooks
 *      defaultChainId: 1,       // Ethereum Mainnet (optional)
 *      expiresInMinutes: 15,    // Unique session link TTL (default 15m)
 *      onSuccess: ({ sessionId, txHash }) => { ... },
 *      onSettled: ({ sessionId, txHash, amountUsd }) => { ... },
 *      onExpired: ({ sessionId }) => { ... },
 *      onClose: () => { ... },
 *    });
 */
(function () {
  const scriptEl = document.currentScript;
  const baseUrl = scriptEl && scriptEl.src ? new URL(scriptEl.src).origin : window.location.origin;

  async function createSession(opts) {
    const { apiKey, productId, quantity, amountUsd, itemName, orderId, successUrl, expiresInMinutes, metadata } = opts || {};
    if (!apiKey || (!productId && !amountUsd)) {
      throw new Error("Solify: apiKey (data-solify-key) and either productId (data-solify-product) or amountUsd (data-amount) are required.");
    }
    const payload = {
      orderId: orderId || undefined,
      successUrl: successUrl || undefined,
      expiresInMinutes: expiresInMinutes ? Number(expiresInMinutes) : undefined,
      metadata: metadata || undefined,
    };
    if (productId) {
      payload.productId = String(productId).trim();
      if (quantity) payload.quantity = Number(quantity);
      if (itemName) payload.itemName = itemName;
    } else {
      payload.amountUsd = Number(amountUsd);
      payload.itemName = itemName || "Store Order";
    }
    const res = await fetch(`${baseUrl}/api/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.checkoutUrl) {
      const err = new Error(data.error || "Failed to create Solify checkout session");
      err.code = data.code;
      err.availableStock = data.availableStock;
      throw err;
    }
    return data;
  }

  async function getProduct(productId) {
    const res = await fetch(`${baseUrl}/api/v1/products/${encodeURIComponent(productId)}`);
    const data = await res.json();
    if (!res.ok || !data.product) {
      throw new Error(data.error || "Product not found");
    }
    return data.product;
  }

  async function getSessionStatus(sessionId) {
    const res = await fetch(`${baseUrl}/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
    const data = await res.json();
    if (!res.ok || !data.session) {
      throw new Error(data.error || "Session not found");
    }
    return data.session;
  }

  async function cancelSession(sessionId) {
    const res = await fetch(`${baseUrl}/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}/cancel`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Unable to cancel session");
    }
    return data;
  }

  async function openSolifyCheckout(opts) {
    const existing = document.getElementById("solify-embed-overlay");
    if (existing) existing.remove();

    // Open modal shell immediately on click (0ms delay) with a sleek loader while session initializes
    const isMobile = window.innerWidth <= 640;
    const overlay = document.createElement("div");
    overlay.id = "solify-embed-overlay";
    overlay.style.cssText = isMobile
      ? "position:fixed;inset:0;z-index:999999;background:rgba(4,4,6,0.82);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;padding:0;"
      : "position:fixed;inset:0;z-index:999999;background:rgba(4,4,6,0.82);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;";

    const modal = document.createElement("div");
    modal.style.cssText = isMobile
      ? "position:relative;width:100%;max-width:100%;height:92dvh;max-height:92dvh;background:#09090b;border:1px solid #27272a;border-bottom:0;border-radius:16px 16px 0 0;overflow:hidden;box-shadow:0 -12px 48px rgba(0,0,0,0.75);"
      : "position:relative;width:100%;max-width:1060px;height:min(92vh,760px);max-height:92vh;background:#09090b;border:1px solid #27272a;border-radius:14px;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,0.75);transition:height 0.16s ease;";

    const loader = document.createElement("div");
    loader.style.cssText =
      "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#09090b;color:#a1a1aa;font-family:Inter,system-ui,sans-serif;font-size:13px;z-index:5;";
    loader.innerHTML =
      '<div style="width:26px;height:26px;border-radius:999px;border:2.5px solid #27272a;border-top-color:#00E599;animation:solifySpin 0.7s linear infinite;"></div><div>Opening Solify Checkout...</div><style>@keyframes solifySpin{to{transform:rotate(360deg)}}</style>';

    let revealed = false;
    let pendingHeight = null;
    let fallbackTimer = null;
    const applyModalHeight = (h) => {
      if (isMobile) return;
      if (Number(h) > 200) {
        const maxPx = Math.floor(window.innerHeight * 0.92);
        modal.style.height = `${Math.min(Math.ceil(h), maxPx)}px`;
      }
    };
    const revealCheckout = () => {
      if (revealed) return;
      revealed = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (pendingHeight) applyModalHeight(pendingHeight);
      iframe.style.opacity = "1";
      loader.remove();
    };

    const close = () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
      window.removeEventListener("message", onMessage);
      overlay.remove();
      if (typeof opts.onClose === "function") opts.onClose();
    };

    const onMessage = (event) => {
      if (event.origin !== baseUrl) return;
      if (event.data?.type === "solify:ready") {
        revealCheckout();
        return;
      }
      if (event.data?.type === "solify:resize" && Number(event.data.height) > 200) {
        pendingHeight = event.data.height;
        if (revealed) applyModalHeight(pendingHeight);
        return;
      }
      if (event.data?.type === "solify:payment_submitted") {
        if (typeof opts.onSuccess === "function") opts.onSuccess(event.data);
      } else if (event.data?.type === "solify:payment_settled") {
        if (typeof opts.onSettled === "function") opts.onSettled(event.data);
        else if (typeof opts.onSuccess === "function") opts.onSuccess(event.data);
      } else if (event.data?.type === "solify:session_expired") {
        if (typeof opts.onExpired === "function") opts.onExpired(event.data);
      }
    };
    window.addEventListener("message", onMessage);

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "✕";
    closeBtn.setAttribute("aria-label", "Close Solify Checkout");
    closeBtn.style.cssText =
      "position:absolute;top:12px;right:14px;z-index:10;background:#18181b;color:#fafafa;border:1px solid #3f3f46;border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:13px;";
    closeBtn.onclick = close;

    modal.appendChild(closeBtn);
    modal.appendChild(loader);
    overlay.appendChild(modal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    document.body.appendChild(overlay);

    let data;
    try {
      data = await createSession(opts);
    } catch (err) {
      close();
      alert(`Solify Checkout Error: ${err.message}`);
      return null;
    }

    const query = new URLSearchParams({ embed: "1" });
    if (opts.defaultChainId) query.set("chain", String(opts.defaultChainId));

    const iframe = document.createElement("iframe");
    const safeCheckoutUrl = data.sessionId
      ? `${baseUrl}/checkout/${encodeURIComponent(data.sessionId)}`
      : data.checkoutUrl;
    iframe.src = `${safeCheckoutUrl}?${query.toString()}`;
    iframe.setAttribute("scrolling", isMobile ? "yes" : "no");
    iframe.style.cssText = isMobile
      ? "width:100%;height:100%;border:0;display:block;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#09090b;opacity:0;transition:opacity 0.18s ease;"
      : "width:100%;height:100%;border:0;display:block;overflow:hidden;background:#09090b;opacity:0;transition:opacity 0.18s ease;";
    iframe.onload = () => {
      // Wait for solify:ready (after session, chains, tokens & initial quote load); 8s safety fallback
      fallbackTimer = setTimeout(revealCheckout, 8000);
    };

    modal.appendChild(iframe);
    return data;
  }

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-solify-key]") : null;
    if (!btn) return;
    e.preventDefault();
    openSolifyCheckout({
      apiKey: btn.getAttribute("data-solify-key"),
      productId: btn.getAttribute("data-solify-product") || undefined,
      quantity: btn.getAttribute("data-quantity") ? Number(btn.getAttribute("data-quantity")) : undefined,
      amountUsd: btn.getAttribute("data-amount"),
      itemName: btn.getAttribute("data-item") || (btn.getAttribute("data-solify-product") ? undefined : btn.textContent.trim()),
      orderId: btn.getAttribute("data-order-id"),
      successUrl: btn.getAttribute("data-success-url"),
      defaultChainId: btn.getAttribute("data-chain") ? Number(btn.getAttribute("data-chain")) : undefined,
      expiresInMinutes: btn.getAttribute("data-expires") ? Number(btn.getAttribute("data-expires")) : undefined,
    });
  });

  window.Solify = {
    createSession,
    getSessionStatus,
    cancelSession,
    getProduct,
    openCheckout: openSolifyCheckout,
  };
})();
