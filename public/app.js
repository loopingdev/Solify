const $ = (id) => document.getElementById(id);

const urlChainParam = Number(new URLSearchParams(window.location.search).get("chain") || 0);

const state = {
  chains: [],
  selectedChainId: urlChainParam > 0 ? urlChainParam : 1, // Default to Ethereum Mainnet (1)
  presetTokens: [],
  trendingTokens: [],
  ltTokens: [],
  ltPage: 1,
  whPage: 1,
  selectedTokenAddr: null,
  selectedTokenLabel: "",
  session: null,
  activeQuote: null,
  evmAccount: null,
  solanaAccount: null,
  solanaProvider: null,
  authToken: sessionStorage.getItem("solify_auth_token") || null,
  authWallet: null,
  ownedStores: [],
  activeOwnedStoreId: null,
  revealSecret: false,
  quoteTimerId: null,
  quoteSecondsLeft: 0,
  quoteLockedAt: 0,
  sessionTimerId: null,
  sessionEventSource: null,
  autoRefreshTimerId: null,
  autoRefreshCountdown: 10,
  quoteSeq: 0,
  merchantSubTab: "overview",
  docsSnippetTab: "html",
  orderFilter: "all",
  ordersPage: 1,
  ordersPerPage: 10,
};

const QUOTE_LOCK_SECONDS = 60;
const AUTO_REFRESH_SECONDS = 10;

function shortAddr(a) {
  if (!a || a.length < 12) return a || "";
  return `${a.slice(0, 6)}...${a.slice(-4)}`;
}

function fmtUsd(v) {
  if (v == null || !Number.isFinite(Number(v)) || Number(v) <= 0) return "—";
  const n = Number(v);
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toPrecision(3)}`;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlightWithRegex(text, regex, classify) {
  let out = "";
  let lastIdx = 0;
  let m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(text.slice(lastIdx, m.index));
    }
    const cls = classify(m);
    out += cls ? `<span class="${cls}">${escapeHtml(m[0])}</span>` : escapeHtml(m[0]);
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < text.length) {
    out += escapeHtml(text.slice(lastIdx));
  }
  return out;
}

function highlightCode(raw, lang) {
  const text = String(raw || "");
  if (lang === "html") {
    return highlightWithRegex(
      text,
      /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w-]*)|(\/?>)|(\b[a-zA-Z_:][\w:.-]*)(?==)|("[^"]*"|'[^']*')/g,
      (m) => (m[1] ? "tok-comment" : m[2] ? "tok-tag" : m[3] ? "tok-punct" : m[4] ? "tok-attr" : m[5] ? "tok-string" : "")
    );
  }
  if (lang === "bash") {
    return highlightWithRegex(
      text,
      /(#[^\n]*)|('[^']*'|"[^"]*")|(\bcurl\b|\bPOST\b|\bGET\b|\bPUT\b)|(\s-[A-Za-z]+)(?=\s)|(\bhttps?:\/\/[^\s"'\\]+)/g,
      (m) => (m[1] ? "tok-comment" : m[2] ? "tok-string" : m[3] ? "tok-keyword" : m[4] ? "tok-attr" : m[5] ? "tok-fn" : "")
    );
  }
  // Default: js / jsx
  return highlightWithRegex(
    text,
    /(\/\/[^\n]*)|(`[^`]*`|"[^"]*"|'[^']*')|(\b(?:import|from|export|function|const|let|var|return|if|else|async|await|new)\b)|(\b\d+(?:\.\d+)?\b)|(<\/?[a-zA-Z][\w-]*)|(\b[a-zA-Z_][\w]*)(?=\s*\()|(\b[a-zA-Z_][\w]*)(?=\s*:)/g,
    (m) =>
      m[1]
        ? "tok-comment"
        : m[2]
          ? "tok-string"
          : m[3]
            ? "tok-keyword"
            : m[4]
              ? "tok-num"
              : m[5]
                ? "tok-tag"
                : m[6]
                  ? "tok-fn"
                  : m[7]
                    ? "tok-attr"
                    : ""
  );
}

function setHighlightedCode(elId, rawCode, lang) {
  const el = $(elId);
  if (!el) return;
  const raw = rawCode != null ? rawCode : el.textContent;
  el.innerHTML = highlightCode(raw, lang);
}

function applyAllCodeHighlights() {
  const origin = window.location.origin;
  ["embedHtmlCode", "embedReactCode", "embedCurlCode"].forEach((id) => {
    const el = $(id);
    if (el && el.textContent.includes("http://localhost:4200") && origin !== "http://localhost:4200") {
      el.textContent = el.textContent.replaceAll("http://localhost:4200", origin);
    }
  });
  setHighlightedCode("embedHtmlCode", null, "html");
  setHighlightedCode("embedReactCode", null, "js");
  setHighlightedCode("embedCurlCode", null, "bash");
  setHighlightedCode("embedWebhookCode", null, "js");
  setHighlightedCode("webhookVerifyCode", null, "js");
}

function setStatus(msg, type = "") {
  const el = $("checkoutStatus");
  if (!msg) {
    el.classList.add("hidden");
    return;
  }
  el.textContent = msg;
  el.className = `alert ${type}`;
  el.classList.remove("hidden");
}

function stopAutoRefresh() {
  if (state.autoRefreshTimerId) {
    clearInterval(state.autoRefreshTimerId);
    state.autoRefreshTimerId = null;
  }
}

function startAutoRefresh() {
  stopAutoRefresh();
  state.autoRefreshCountdown = AUTO_REFRESH_SECONDS;
  const label = $("autoRefreshLabel");
  if (label) label.textContent = `Live rate auto-refreshes in ${state.autoRefreshCountdown}s`;

  state.autoRefreshTimerId = setInterval(() => {
    const onCheckout = !$("tab-checkout").classList.contains("hidden");
    const modalOpen = !$("paymentInvoiceModal").classList.contains("hidden");
    if (!onCheckout || modalOpen) return;

    state.autoRefreshCountdown -= 1;
    if (state.autoRefreshCountdown <= 0) {
      state.autoRefreshCountdown = AUTO_REFRESH_SECONDS;
      requestQuote({ silent: true });
    }
    if (label) label.textContent = `Live rate auto-refreshes in ${state.autoRefreshCountdown}s`;
  }, 1000);
}

const MERCHANT_SUB_SLUGS = {
  overview: "/merchant",
  orders: "/merchant/orders",
  links: "/merchant/links",
  products: "/merchant/products",
  webhooks: "/merchant/webhooks",
  create: "/merchant/new-store",
};

const DOCS_TAB_SLUGS = {
  html: "/docs",
  react: "/docs/react",
  api: "/docs/api",
  webhooks: "/docs/webhooks",
};

function resolveRouteFromPath(pathname) {
  const clean = (pathname || "/").replace(/\/+$/, "") || "/";
  const parts = clean.split("/").filter(Boolean);
  if (parts.length === 0) {
    return { tab: "home", merchantSub: "overview", docsTab: "html" };
  }
  const head = parts[0].toLowerCase();
  const sub = (parts[1] || "").toLowerCase();
  if (head === "merchant") {
    const subMap = {
      "": "overview",
      overview: "overview",
      orders: "orders",
      links: "links",
      products: "products",
      webhooks: "webhooks",
      "new-store": "create",
      create: "create",
    };
    return { tab: "merchant", merchantSub: subMap[sub] || "overview", docsTab: state.docsSnippetTab || "html" };
  }
  if (head === "docs" || head === "integrate") {
    const tabMap = {
      "": "html",
      html: "html",
      react: "react",
      api: "api",
      webhooks: "webhooks",
    };
    return { tab: "embed", merchantSub: state.merchantSubTab || "overview", docsTab: tabMap[sub] || "html" };
  }
  return { tab: "home", merchantSub: "overview", docsTab: "html" };
}

function syncUrlSlug(targetPath, title, opts = {}) {
  if (opts.skipHistory) return;
  if (window.location.search.includes("embed=1")) return;
  if (window.location.pathname.startsWith("/checkout/") || window.location.pathname.startsWith("/pay/")) {
    // Allow leaving checkout/pay when user clicks a top nav tab explicitly
    if (!opts.force) return;
  }
  if (title) document.title = title;
  if (window.location.pathname !== targetPath) {
    const fn = opts.replace ? "replaceState" : "pushState";
    window.history[fn]({ path: targetPath }, "", targetPath);
  }
}

function switchTab(tabName, opts = {}) {
  document.documentElement.removeAttribute("data-boot-tab");
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  ["home", "checkout", "merchant", "embed"].forEach((t) => {
    const el = $(`tab-${t}`);
    if (el) el.classList.toggle("hidden", t !== tabName);
  });
  if (tabName === "checkout") {
    if (!state.activeQuote && state.selectedTokenAddr) {
      requestQuote();
    }
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }

  if (tabName === "home") {
    syncUrlSlug("/", "Solify — Accept Any Token. Settle in Solana USDC.", { ...opts, force: true });
  } else if (tabName === "merchant") {
    const slug = MERCHANT_SUB_SLUGS[state.merchantSubTab] || "/merchant";
    const subLabel = state.merchantSubTab === "overview" ? "" : ` · ${state.merchantSubTab.replace(/^./, (c) => c.toUpperCase())}`;
    syncUrlSlug(slug, `Merchant Console${subLabel} — Solify`, { ...opts, force: true });
  } else if (tabName === "embed") {
    const slug = DOCS_TAB_SLUGS[state.docsSnippetTab] || "/docs";
    const tabLabel = state.docsSnippetTab === "html" ? "" : ` · ${state.docsSnippetTab.toUpperCase()}`;
    syncUrlSlug(slug, `Docs${tabLabel} — Solify`, { ...opts, force: true });
  }
  if (typeof syncAllBeTabIndicators === "function") {
    requestAnimationFrame(syncAllBeTabIndicators);
  }
}

function renderChainAvatar(chain) {
  if (chain?.logoUri) {
    return `<img class="chain-avatar" src="${escapeHtml(chain.logoUri)}" alt="" onerror="this.style.display='none'" />`;
  }
  const letters = (chain?.nativeSymbol || chain?.name || "?").slice(0, 2).toUpperCase();
  return `<span class="chain-avatar-fb">${escapeHtml(letters)}</span>`;
}

async function initSession() {
  const isEmbed = window.location.search.includes("embed=1");
  if (isEmbed) {
    document.documentElement.classList.add("embed-mode");
    document.body.classList.add("embed-mode");
    $("topbar").classList.add("hidden");
    const reportHeight = () => {
      if (window.parent && window.parent !== window) {
        const mainEl = document.querySelector(".main");
        const h = mainEl ? Math.ceil(mainEl.getBoundingClientRect().height + 24) : document.body.scrollHeight;
        window.parent.postMessage({ type: "solify:resize", height: h }, "*");
      }
    };
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(reportHeight).observe(document.body);
    }
    setTimeout(reportHeight, 120);
  }

  // 1a. Unique 1-Link Customer Session (/pay/lnk_.../cs_...)
  const payLinkSessionMatch = window.location.pathname.match(/^\/pay\/([^/?#]+)\/([^/?#]+)/);
  if (payLinkSessionMatch) {
    const [, linkId, sessionId] = payLinkSessionMatch;
    state.paymentLinkId = linkId;
    const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
    const data = await res.json();
    if (res.ok && data.session) {
      state.session = data.session;
      renderSessionHeader();
      if (!isEmbed) {
        $("topbar").classList.add("hidden");
        $("standaloneCheckoutBar").classList.remove("hidden");
      }
      $("demoCheckoutBanner").classList.add("hidden");
      switchTab("checkout");
      return { autoQuote: data.session.status === "open" };
    }
  }

  // 1b. Reusable Stripe-style 1-Link Checkout fallback (/pay/lnk_...) -> assign unique session slug in URL
  const payLinkMatch = window.location.pathname.match(/^\/pay\/([^/?#]+)$/);
  if (payLinkMatch) {
    const linkId = payLinkMatch[1];
    state.paymentLinkId = linkId;
    const res = await fetch(`/api/v1/payment-links/${encodeURIComponent(linkId)}`);
    const data = await res.json();
    if (res.ok && data.session) {
      state.session = data.session;
      const nextUrl = `/pay/${encodeURIComponent(linkId)}/${encodeURIComponent(data.session.id)}${window.location.search}`;
      window.history.replaceState(null, "", nextUrl);
      renderSessionHeader();
      // Distraction-free standalone Stripe-style checkout
      $("topbar").classList.add("hidden");
      $("standaloneCheckoutBar").classList.remove("hidden");
      $("demoCheckoutBanner").classList.add("hidden");
      switchTab("checkout");
      return { autoQuote: true };
    }
  }

  // 2. Direct Hosted Checkout Session (/checkout/cs_...)
  const pathMatch = window.location.pathname.match(/^\/checkout\/([^/?#]+)/);
  if (pathMatch) {
    const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(pathMatch[1])}`);
    const data = await res.json();
    if (res.ok && data.session) {
      state.session = data.session;
      renderSessionHeader();
      if (!isEmbed) {
        $("topbar").classList.add("hidden");
        $("standaloneCheckoutBar").classList.remove("hidden");
      }
      $("demoCheckoutBanner").classList.add("hidden");
      switchTab("checkout");
      return { autoQuote: data.session.status === "open" };
    }
  }

  // 3. Default Landing: Product Homepage (real checkout opens via /demo, /pay/:linkId, or /checkout/:sessionId)
  if (isEmbed) {
    const res = await fetch("/api/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": "pk_solify_demo_hackathon_2026",
      },
      body: JSON.stringify({
        amountUsd: 25,
        itemName: "Demo Order — Pro Developer License",
        orderId: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
      }),
    });
    const data = await res.json();
    state.session = data.session;
    renderSessionHeader();
    $("demoCheckoutBanner").classList.remove("hidden");
    switchTab("checkout");
    return { autoQuote: true };
  }
  const route = resolveRouteFromPath(window.location.pathname);
  switchMerchantSubTab(route.merchantSub, { skipHistory: true });
  switchDocsSnippetTab(route.docsTab, { skipHistory: true });
  switchTab(route.tab, { skipHistory: true });
  return { autoQuote: false };
}

function stopSessionExpiryTimer() {
  if (state.sessionTimerId) {
    clearInterval(state.sessionTimerId);
    state.sessionTimerId = null;
  }
}

function stopSessionEventStream() {
  if (state.sessionEventSource) {
    state.sessionEventSource.close();
    state.sessionEventSource = null;
  }
  if (state.sessionPollTimerId) {
    clearInterval(state.sessionPollTimerId);
    state.sessionPollTimerId = null;
  }
}

function handleSessionSettled(session) {
  stopSessionExpiryTimer();
  stopAutoRefresh();
  stopQuoteCountdown();
  state.session = session;
  $("sessionExpiredBanner")?.classList.add("hidden");
  const settledBanner = $("sessionSettledBanner");
  if (settledBanner) settledBanner.classList.remove("hidden");
  const detailEl = $("sessionSettledDetail");
  if (detailEl) {
    const txShort = session.payment?.txHash ? ` (${shortAddr(session.payment.txHash)})` : "";
    detailEl.textContent = `$${Number(session.amountUsd).toFixed(2)} USDC confirmed in merchant's Solana wallet${txShort}.`;
  }
  const expLink = $("sessionSettledExplorer");
  if (expLink) {
    if (session.payment?.explorerUrl) {
      expLink.href = session.payment.explorerUrl;
      expLink.classList.remove("hidden");
    } else {
      expLink.classList.add("hidden");
    }
  }
  const lbl = $("sessionExpiresLabel");
  if (lbl) {
    lbl.textContent = "Settled";
    lbl.style.color = "var(--accent)";
  }
  const btn = $("primaryActionBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Payment Settled (Solana USDC)";
  }
  setPayModalStatus(`Payment confirmed! $${Number(session.amountUsd).toFixed(2)} USDC settled on Solana.`, "ok");

  if (window.parent && window.parent !== window) {
    window.parent.postMessage(
      {
        type: "solify:payment_settled",
        sessionId: session.id,
        txHash: session.payment?.txHash,
        amountUsd: session.amountUsd,
      },
      "*"
    );
  }

  if (session.successUrl) {
    setTimeout(() => {
      window.location.href = session.successUrl;
    }, 2500);
  }
}

function subscribeToSessionEvents(sessionId) {
  stopSessionEventStream();
  if (!sessionId) return;

  if (typeof EventSource !== "undefined") {
    const es = new EventSource(`/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}/events`);
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (!msg?.session) return;
        if (msg.session.status === "settled") {
          handleSessionSettled(msg.session);
          stopSessionEventStream();
        } else if (msg.session.status === "expired") {
          handleSessionExpired();
          stopSessionEventStream();
        }
      } catch {
        // ignore malformed SSE heartbeat
      }
    };
    state.sessionEventSource = es;
  }

  // Serverless-safe polling fallback (checks Solana QR / bridge settlement & expiry on demand)
  state.sessionPollTimerId = setInterval(async () => {
    if (!state.session || state.session.id !== sessionId) return;
    if (state.session.status === "settled" || state.session.status === "expired") {
      stopSessionEventStream();
      return;
    }
    try {
      const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}?check=1`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.session?.status === "settled") {
        handleSessionSettled(data.session);
        stopSessionEventStream();
      } else if (data?.session?.status === "expired") {
        handleSessionExpired();
        stopSessionEventStream();
      }
    } catch {
      // ignore transient poll errors
    }
  }, 6000);
}

function handleSessionExpired() {
  stopSessionExpiryTimer();
  stopAutoRefresh();
  if (state.session) state.session.status = "expired";
  const lbl = $("sessionExpiresLabel");
  if (lbl) {
    lbl.textContent = "Expired";
    lbl.style.color = "var(--danger)";
  }
  const banner = $("sessionExpiredBanner");
  if (banner) banner.classList.remove("hidden");
  const btn = $("primaryActionBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Payment Link Expired";
  }
  const autoLbl = $("autoRefreshLabel");
  if (autoLbl) autoLbl.textContent = "Session expired after 15 minutes";
  closePaymentInvoiceModal();
  if (window.parent && window.parent !== window && state.session) {
    window.parent.postMessage({ type: "solify:session_expired", sessionId: state.session.id }, "*");
  }
}

function startSessionExpiryTimer() {
  stopSessionExpiryTimer();
  const s = state.session;
  const lbl = $("sessionExpiresLabel");
  const banner = $("sessionExpiredBanner");
  if (!s || !s.expiresAt) return;

  if (s.status === "settled" || s.status === "submitted") {
    if (banner) banner.classList.add("hidden");
    if (lbl) {
      lbl.textContent = s.status === "settled" ? "Paid" : "Submitted";
      lbl.style.color = "var(--accent)";
    }
    return;
  }

  const expMs = new Date(s.expiresAt).getTime();
  if (s.status === "expired" || !Number.isFinite(expMs) || Date.now() >= expMs) {
    handleSessionExpired();
    return;
  }

  if (banner) banner.classList.add("hidden");

  const tick = () => {
    const remainingSec = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
    if (remainingSec <= 0) {
      handleSessionExpired();
      return;
    }
    const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
    const ss = String(remainingSec % 60).padStart(2, "0");
    if (lbl) {
      lbl.textContent = `${mm}:${ss}`;
      lbl.style.color = remainingSec <= 120 ? "var(--warn)" : "var(--accent)";
    }
  };

  tick();
  state.sessionTimerId = setInterval(tick, 1000);
}

function renderSessionHeader() {
  const s = state.session;
  if (!s) return;
  $("merchantNameLabel").textContent = s.merchantName;
  $("orderItemTitle").textContent = s.itemName;
  $("orderPriceDisplay").textContent = `$${Number(s.amountUsd).toFixed(2)}`;
  $("merchantWalletLabel").textContent = shortAddr(s.solanaSettlementWallet);
  $("merchantWalletLabel").title = s.solanaSettlementWallet;
  $("sessionIdLabel").textContent = s.id;
  $("sessionSettledBanner")?.classList.add("hidden");
  if (s.status === "settled") {
    handleSessionSettled(s);
  } else {
    startSessionExpiryTimer();
    subscribeToSessionEvents(s.id);
  }
}

async function cachedFetchJson(url, ttlMs) {
  const cacheKey = `solify_cache:${url}`;
  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.exp > Date.now() && parsed.data) {
        return parsed.data;
      }
    }
  } catch {
    // ignore storage errors
  }
  const res = await fetch(url);
  const data = await res.json();
  if (res.ok) {
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify({ exp: Date.now() + ttlMs, data }));
    } catch {
      // ignore quota errors
    }
  }
  return data;
}

async function loadChains() {
  // Fetch chains list AND initial chain's tokens + trending in parallel (eliminates 4.5s waterfall)
  const [chainsData] = await Promise.all([
    cachedFetchJson("/api/v1/chains", 10 * 60 * 1000),
    loadChainTokensAndTrending(),
  ]);
  state.chains = chainsData.chains || [];
  $("chainCountBadge").textContent = `${state.chains.length} Mainnets`;
  if (!state.chains.some((c) => c.chainId === state.selectedChainId) && state.chains[0]) {
    state.selectedChainId = state.chains[0].chainId;
    await loadChainTokensAndTrending();
  }
  renderChainDropdown("");
  updateChainTrigger();
}

function updateChainTrigger() {
  const ch = state.chains.find((c) => c.chainId === state.selectedChainId);
  if (!ch) return;
  $("chainTriggerLabel").innerHTML = `
    ${renderChainAvatar(ch)}
    <span>${escapeHtml(ch.name)}</span>
    <span class="mono" style="font-size:11px;color:var(--text-3);">${escapeHtml(ch.nativeSymbol)} · ${ch.chainId}</span>
  `;
}

function renderChainDropdown(filterText) {
  const q = (filterText || "").trim().toLowerCase();
  const list = q
    ? state.chains.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.nativeSymbol.toLowerCase().includes(q) ||
        String(c.chainId).includes(q)
    )
    : state.chains;

  $("chainDropdownList").innerHTML = list.length
    ? list
      .map(
        (c) => `
          <button type="button" class="dropdown-item ${c.chainId === state.selectedChainId ? "selected" : ""}" data-cid="${c.chainId}">
            <span class="dropdown-trigger-left">
              ${renderChainAvatar(c)}
              <span>${escapeHtml(c.name)}</span>
            </span>
            <span class="dropdown-item-sub mono">${escapeHtml(c.nativeSymbol)} · ${c.chainId}</span>
          </button>
        `
      )
      .join("")
    : `<div style="padding:12px;text-align:center;color:var(--text-3);font-size:12px;">No matching mainnet</div>`;

  $("chainDropdownList").querySelectorAll(".dropdown-item").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.selectedChainId = Number(btn.dataset.cid);
      $("chainDropdownMenu").classList.add("hidden");
      $("chainSearchInput").value = "";
      updateChainTrigger();
      await loadChainTokensAndTrending();
    });
  });
}

async function loadChainTokensAndTrending() {
  const cid = state.selectedChainId;
  state.activeQuote = null;
  state.selectedTokenAddr = null;
  $("tokenSearchInput").value = "";
  $("quoteSummaryBox").classList.add("hidden");
  $("quoteEmptyState").classList.remove("hidden");
  $("primaryActionBtn").disabled = true;
  $("primaryActionBtn").textContent = "Finding best route...";
  setStatus("");
  $("ltTableTitle").textContent = "Trending";
  $("ltPaginationBar")?.classList.add("hidden");
  $("ltTableBody").innerHTML = `<div style="padding:14px;color:var(--text-3);font-size:12px;">Loading CoinGecko Pro Onchain pools...</div>`;

  const [tokData, cgData] = await Promise.all([
    cachedFetchJson(`/api/v1/tokens/${cid}`, 5 * 60 * 1000),
    cachedFetchJson(`/api/v1/coingecko/trending/${cid}`, 60 * 1000),
  ]);

  state.presetTokens = tokData.tokens || [];
  state.trendingTokens = cgData.tokens || [];

  if (state.presetTokens.length > 0) {
    state.selectedTokenAddr = state.presetTokens[0].address;
    state.selectedTokenLabel = state.presetTokens[0].symbol;
  }

  renderQuickTokenPills();
  renderLongTailTable(state.trendingTokens);

  // Automatically compute quote right away whenever Checkout is visible
  if (!$("tab-checkout").classList.contains("hidden") && state.selectedTokenAddr) {
    await requestQuote();
  }
}

function renderQuickTokenPills() {
  const top = state.presetTokens.slice(0, 7);
  $("quickTokenPills").innerHTML = top
    .map((t) => {
      const active = state.selectedTokenAddr?.toLowerCase() === t.address.toLowerCase();
      const img = t.logoURI ? `<img src="${escapeHtml(t.logoURI)}" alt="" onerror="this.style.display='none'" />` : "";
      return `
        <button type="button" class="token-pill ${active ? "active" : ""}" data-addr="${escapeHtml(t.address)}" data-sym="${escapeHtml(t.symbol)}">
          ${img}
          <span>${escapeHtml(t.symbol)}</span>
        </button>
      `;
    })
    .join("");

  $("quickTokenPills").querySelectorAll(".token-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedTokenAddr = btn.dataset.addr;
      state.selectedTokenLabel = btn.dataset.sym;
      $("tokenSearchInput").value = "";
      renderQuickTokenPills();
      highlightSelectedRow();
      requestQuote();
    });
  });
}

const LT_PAGE_SIZE = 5;

function renderLongTailTable(tokens, resetPage = true) {
  const body = $("ltTableBody");
  const pagBar = $("ltPaginationBar");
  if (tokens) {
    state.ltTokens = tokens;
    if (resetPage) state.ltPage = 1;
  }
  const list = state.ltTokens || [];
  if (!list.length) {
    body.innerHTML = `<div style="padding:14px;color:var(--text-3);font-size:12px;">No CoinGecko pools returned for this query. Choose a verified token above or paste a contract address.</div>`;
    pagBar?.classList.add("hidden");
    return;
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / LT_PAGE_SIZE));
  if (state.ltPage > totalPages) state.ltPage = totalPages;
  if (state.ltPage < 1) state.ltPage = 1;

  const startIdx = (state.ltPage - 1) * LT_PAGE_SIZE;
  const pageItems = list.slice(startIdx, startIdx + LT_PAGE_SIZE);

  body.innerHTML = pageItems
    .map((t) => {
      const active = state.selectedTokenAddr?.toLowerCase() === t.address.toLowerCase();
      const chg =
        t.priceChange24hPct != null
          ? `<span class="${t.priceChange24hPct >= 0 ? "pos" : "neg"}">${t.priceChange24hPct >= 0 ? "+" : ""}${t.priceChange24hPct.toFixed(1)}%</span>`
          : "—";
      const img = t.logoURI
        ? `<img src="${escapeHtml(t.logoURI)}" alt="" onerror="this.style.display='none'" />`
        : `<span class="chain-avatar-fb">${escapeHtml((t.symbol || "?").slice(0, 2))}</span>`;
      return `
        <button type="button" class="lt-row ${active ? "active" : ""}" data-addr="${escapeHtml(t.address)}" data-sym="${escapeHtml(t.symbol)}">
          <span class="lt-token-cell">
            ${img}
            <span style="min-width:0;">
              <div class="lt-sym">${escapeHtml(t.symbol)}</div>
              <div class="lt-name">${escapeHtml(t.name)}</div>
            </span>
          </span>
          <span class="text-right num">${fmtUsd(t.priceUsd)}</span>
          <span class="text-right num">${chg}</span>
          <span class="text-right num" style="color:var(--text-2);">${fmtUsd(t.liquidityUsd)}</span>
        </button>
      `;
    })
    .join("");

  if (pagBar) {
    if (total > LT_PAGE_SIZE) {
      pagBar.classList.remove("hidden");
      const endIdx = Math.min(startIdx + pageItems.length, total);
      $("ltPageInfo").textContent = `Showing ${startIdx + 1}–${endIdx} of ${total}`;
      $("ltPageNum").textContent = `${state.ltPage} / ${totalPages}`;
      $("ltPrevBtn").disabled = state.ltPage <= 1;
      $("ltNextBtn").disabled = state.ltPage >= totalPages;
    } else {
      pagBar.classList.add("hidden");
    }
  }

  body.querySelectorAll(".lt-row").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedTokenAddr = row.dataset.addr;
      state.selectedTokenLabel = row.dataset.sym;
      renderQuickTokenPills();
      highlightSelectedRow();
      requestQuote();
    });
  });
}

function highlightSelectedRow() {
  $("ltTableBody").querySelectorAll(".lt-row").forEach((row) => {
    row.classList.toggle("active", row.dataset.addr.toLowerCase() === (state.selectedTokenAddr || "").toLowerCase());
  });
}

async function searchCoinGeckoTokens() {
  const q = $("tokenSearchInput").value.trim();
  if (!q) {
    $("ltTableTitle").textContent = "Trending";
    renderLongTailTable(state.trendingTokens);
    return;
  }

  $("ltTableTitle").textContent = `CoinGecko Search: "${q.slice(0, 20)}"`;
  $("ltTableBody").innerHTML = `<div style="padding:14px;color:var(--text-3);font-size:12px;">Searching CoinGecko Pro Onchain API...</div>`;

  const res = await fetch(`/api/v1/coingecko/search/${state.selectedChainId}?q=${encodeURIComponent(q)}`);
  const data = await res.json();
  const hits = data.tokens || [];
  renderLongTailTable(hits);

  if (hits.length === 1) {
    state.selectedTokenAddr = hits[0].address;
    state.selectedTokenLabel = hits[0].symbol;
    highlightSelectedRow();
    await requestQuote();
  }
}

async function requestQuote(opts = {}) {
  if (!state.session) return;
  if (state.session.status === "expired") {
    handleSessionExpired();
    return;
  }
  const payToken = state.selectedTokenAddr || $("tokenSearchInput").value.trim();
  if (!payToken) return;

  const seq = ++state.quoteSeq;
  const buyerAddress = state.selectedChainId === 101 ? state.solanaAccount : state.evmAccount;
  if (!opts.silent) {
    $("primaryActionBtn").disabled = true;
    $("primaryActionBtn").textContent = "Calculating live rate...";
    setStatus("");
  }

  try {
    const res = await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(state.session.id)}/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payChainId: state.selectedChainId,
        payToken,
        buyerAddress: buyerAddress || undefined,
      }),
    });
    const data = await res.json();
    if (seq !== state.quoteSeq) return; // Discard stale response
    if (res.status === 410 || data.expired) {
      handleSessionExpired();
      return;
    }
    if (!res.ok || !data.quote) {
      throw new Error(data.error || "Unable to find a settlement route for this token.");
    }

    const q = data.quote;
    state.activeQuote = q;
    state.autoRefreshCountdown = AUTO_REFRESH_SECONDS;
    $("quoteEmptyState").classList.add("hidden");
    $("quoteSummaryBox").classList.remove("hidden");

    const payNum = Number(q.estimatedPayAmountFormatted);
    const payDisplay = `${Number.isFinite(payNum) ? payNum.toFixed(payNum < 1 ? 5 : 3) : q.estimatedPayAmountFormatted} ${q.payToken.symbol}`;
    $("qPayChainLabel").textContent = `Buyer Pays (${q.payChain.name})`;
    $("qPayAmt").textContent = payDisplay;
    $("qSettleAmt").textContent = `${q.settlement.expectedUsdcFormatted} USDC`;
    $("qEtaBadge").textContent = q.estimatedDurationText;

    const cg = q.coingecko || {};
    $("qCoingeckoBox").innerHTML = `
      <div class="cg-intel-head">
        <span>CoinGecko Onchain Verification</span>
        ${cg.coingeckoUrl ? `<a href="${escapeHtml(cg.coingeckoUrl)}" target="_blank" rel="noreferrer">GeckoTerminal ↗</a>` : ""}
      </div>
      <div class="cg-stats num">
        <div><span class="cg-stat-k">Spot Price</span><span class="cg-stat-v">${fmtUsd(cg.priceUsd)}</span></div>
        <div><span class="cg-stat-k">DEX Liquidity</span><span class="cg-stat-v">${fmtUsd(cg.liquidityUsd)}</span></div>
        <div><span class="cg-stat-k">24h Volume</span><span class="cg-stat-v">${fmtUsd(cg.volume24hUsd)}</span></div>
      </div>
      ${cg.lowLiquidityWarning ? `<div class="alert warn" style="margin-top:8px;padding:6px 8px;font-size:11px;">Thin DEX liquidity detected on CoinGecko. Expect slightly higher price impact.</div>` : ""}
    `;

    $("qStepsList").innerHTML = (q.steps || [])
      .map(
        (s) => `
        <div class="timeline-step">
          <div class="step-index">${s.stepNumber}</div>
          <div>
            <div class="step-title">${escapeHtml(s.title)}<span class="step-proto">${escapeHtml(s.protocol)}</span></div>
            <div class="step-desc">${escapeHtml(s.detail)}</div>
          </div>
        </div>
      `
      )
      .join("");

    $("primaryActionBtn").disabled = false;
    $("primaryActionBtn").textContent = `Pay ${payDisplay}`;
    state.quoteLockedAt = Date.now();
    updateQrAndCopyPanel(q, payDisplay);
    if (!$("paymentInvoiceModal").classList.contains("hidden")) {
      populatePaymentInvoiceModal(q, payDisplay);
      startQuoteCountdown();
    }
    if (!$("tab-checkout").classList.contains("hidden")) {
      startAutoRefresh();
    }
  } catch (err) {
    if (seq !== state.quoteSeq) return;
    if (!opts.silent) {
      state.activeQuote = null;
      $("primaryActionBtn").disabled = true;
      $("primaryActionBtn").textContent = "Route unavailable for this token";
      setStatus(err.message || "Quote failed", "error");
    }
  }
}

// --- Solana Wallet Standard Discovery (identical to @solana/wallet-adapter-react) ---
const discoveredStandardWallets = new Map();

function registerStandardWallet(wallet) {
  if (!wallet || !wallet.name || !wallet.features) return;
  const chains = Array.isArray(wallet.chains) ? wallet.chains : [];
  const isSolana =
    chains.some((c) => typeof c === "string" && c.startsWith("solana:")) ||
    Boolean(wallet.features["solana:signMessage"]) ||
    Boolean(wallet.features["solana:signTransaction"]);
  if (!isSolana) return;
  if (!wallet.features["standard:connect"]) return;
  discoveredStandardWallets.set(wallet.name.toLowerCase(), wallet);
}

// Listen for wallets registering via Wallet Standard & announce app readiness
(function initWalletStandardDiscovery() {
  const api = Object.freeze({
    register(...wallets) {
      for (const w of wallets) registerStandardWallet(w);
      // If modal is currently open, refresh it live
      if ($("solanaWalletModal") && !$("solanaWalletModal").classList.contains("hidden")) {
        renderSolanaWalletModalList();
      }
      return () => {
        for (const w of wallets) {
          if (w?.name) discoveredStandardWallets.delete(w.name.toLowerCase());
        }
      };
    },
  });

  window.addEventListener("wallet-standard:register-wallet", (event) => {
    try {
      if (typeof event.detail === "function") event.detail(api);
    } catch {
      // ignore malformed wallet registration
    }
  });

  try {
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
  } catch {
    // ignore
  }
})();

// Official brand logos served locally from /public/wallets/
const WALLET_LOGOS = {
  phantom: "/wallets/phantom.png",
  solflare: "/wallets/solflare.png",
  backpack: "/wallets/backpack.png",
  "okx wallet": "/wallets/okx.png",
  metamask: "/wallets/metamask.png",
  coinbase: "/wallets/coinbase.png",
  rabby: "/wallets/rabby.png",
};

function getWalletLogo(name, providedIcon) {
  if (providedIcon) return providedIcon;
  const lower = String(name || "").toLowerCase();
  if (WALLET_LOGOS[lower]) return WALLET_LOGOS[lower];
  for (const [key, uri] of Object.entries(WALLET_LOGOS)) {
    if (lower.includes(key.split(" ")[0])) return uri;
  }
  return "";
}

function getSolanaWalletAdapters() {
  const byKey = new Map();

  // 1. All Wallet Standard wallets (Phantom, Solflare, Backpack, Jupiter, OKX, Trust, Bitget, MetaMask Solana, etc.)
  for (const [key, w] of discoveredStandardWallets.entries()) {
    byKey.set(key, {
      id: `std:${key}`,
      name: w.name,
      icon: getWalletLogo(w.name, w.icon),
      monogram: w.name.slice(0, 2).toUpperCase(),
      detected: true,
      kind: "standard",
      standardWallet: w,
    });
  }

  // 2. Legacy injected fallbacks (in case an older wallet didn't emit Wallet Standard)
  const legacyList = [
    {
      key: "phantom",
      name: "Phantom",
      monogram: "PH",
      installUrl: "https://phantom.app/",
      provider: window.phantom?.solana?.isPhantom ? window.phantom.solana : window.solana?.isPhantom ? window.solana : null,
    },
    {
      key: "solflare",
      name: "Solflare",
      monogram: "SF",
      installUrl: "https://solflare.com/",
      provider: window.solflare?.isSolflare ? window.solflare : null,
    },
    {
      key: "backpack",
      name: "Backpack",
      monogram: "BP",
      installUrl: "https://backpack.app/",
      provider: window.backpack?.solana || window.xnft?.solana || null,
    },
    {
      key: "okx wallet",
      name: "OKX Wallet",
      monogram: "OX",
      installUrl: "https://www.okx.com/web3",
      provider: window.okxwallet?.solana || null,
    },
  ];

  for (const l of legacyList) {
    if (byKey.has(l.key)) continue;
    byKey.set(l.key, {
      id: `legacy:${l.key}`,
      name: l.name,
      icon: getWalletLogo(l.name, ""),
      monogram: l.monogram,
      installUrl: l.installUrl,
      detected: Boolean(l.provider),
      kind: "legacy",
      provider: l.provider,
    });
  }

  // Show all detected wallets first, then installable recommendations
  return Array.from(byKey.values()).sort((a, b) => Number(b.detected) - Number(a.detected));
}

function bytesToBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary);
}

function setWalletModalStatus(msg, type = "") {
  const el = $("walletModalStatus");
  if (!msg) {
    el.classList.add("hidden");
    return;
  }
  el.textContent = msg;
  el.className = `alert ${type}`;
  el.classList.remove("hidden");
}

// --- EIP-6963 EVM Wallet Discovery (MetaMask, Rabby, Rainbow, Coinbase, etc.) ---
const discoveredEvmWallets = new Map();
(function initEip6963Discovery() {
  window.addEventListener("eip6963:announceProvider", (event) => {
    const detail = event?.detail;
    if (!detail?.info?.name || !detail?.provider) return;
    discoveredEvmWallets.set(detail.info.name.toLowerCase(), {
      id: `evm:${detail.info.rdns || detail.info.name}`,
      name: detail.info.name,
      icon: detail.info.icon || "",
      provider: detail.provider,
    });
  });
  try {
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  } catch {
    // ignore
  }
})();

function renderSolanaWalletModalList(includeEvm = false) {
  const adapters = getSolanaWalletAdapters();
  const solanaRows = adapters
    .map((w) => {
      const iconHtml = w.icon
        ? `<img src="${escapeHtml(w.icon)}" alt="" style="width:26px;height:26px;border-radius:6px;object-fit:contain;" />`
        : `<span class="wallet-badge">${escapeHtml(w.monogram)}</span>`;
      return `
        <button type="button" class="wallet-option" data-adapter-id="${escapeHtml(w.id)}">
          <span class="wallet-option-left">
            ${iconHtml}
            <span>${escapeHtml(w.name)}</span>
          </span>
          <span class="tag ${w.detected ? "green" : ""}">${w.detected ? "Detected" : "Install ↗"}</span>
        </button>
      `;
    })
    .join("");

  let evmSection = "";
  if (includeEvm) {
    const evmList = Array.from(discoveredEvmWallets.values());
    if (evmList.length === 0 && window.ethereum) {
      evmList.push({
        id: "evm:injected",
        name: window.ethereum.isMetaMask ? "MetaMask" : "Browser EVM Wallet",
        icon: "",
        provider: window.ethereum,
      });
    }
    if (evmList.length > 0) {
      const evmRows = evmList
        .map((w) => {
          const logo = getWalletLogo(w.name, w.icon);
          const iconHtml = logo
            ? `<img src="${escapeHtml(logo)}" alt="" style="width:26px;height:26px;border-radius:6px;object-fit:contain;" />`
            : `<span class="wallet-badge">EV</span>`;
          return `
            <button type="button" class="wallet-option" data-evm-id="${escapeHtml(w.id)}">
              <span class="wallet-option-left">
                ${iconHtml}
                <span>${escapeHtml(w.name)}</span>
              </span>
              <span class="tag">EVM</span>
            </button>
          `;
        })
        .join("");
      evmSection = `
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em;">
          EVM Wallets (Pay From EVM Chains)
        </div>
        ${evmRows}
      `;
    }
  }

  $("solanaWalletList").innerHTML = `
    <div style="font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em;">
      Solana Wallets (Merchant Sign-In &amp; Solana Pay)
    </div>
    ${solanaRows}
    ${evmSection}
  `;

  $("solanaWalletList").querySelectorAll("[data-adapter-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const adapter = adapters.find((a) => a.id === btn.dataset.adapterId);
      if (!adapter) return;
      if (!adapter.detected) {
        if (adapter.installUrl) window.open(adapter.installUrl, "_blank", "noreferrer");
        return;
      }
      await authenticateWithSolanaAdapter(adapter);
    });
  });

  $("solanaWalletList").querySelectorAll("[data-evm-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const evmList = Array.from(discoveredEvmWallets.values());
      const picked = evmList.find((w) => w.id === btn.dataset.evmId) || { provider: window.ethereum, name: "EVM Wallet" };
      try {
        setWalletModalStatus(`Connecting to ${picked.name}...`);
        const accounts = await picked.provider.request({ method: "eth_requestAccounts" });
        state.evmAccount = accounts[0];
        updateAuthHeaderButton();
        closeSolanaWalletModal();
      } catch (err) {
        setWalletModalStatus(err.message || "EVM wallet connection cancelled", "error");
      }
    });
  });
}

function openSolanaWalletModal(includeEvm = false) {
  setWalletModalStatus("");
  renderSolanaWalletModalList(includeEvm);
  $("solanaWalletModal").classList.remove("hidden");
}

function closeSolanaWalletModal() {
  $("solanaWalletModal").classList.add("hidden");
}

async function authenticateWithSolanaAdapter(adapter) {
  try {
    setWalletModalStatus(`Connecting to ${adapter.name}...`);
    let pubkey = "";
    let standardAccount = null;

    if (adapter.kind === "standard") {
      const connectFeature = adapter.standardWallet.features["standard:connect"];
      const res = await connectFeature.connect();
      const accounts = res?.accounts || adapter.standardWallet.accounts || [];
      standardAccount =
        accounts.find((a) => !a.chains || a.chains.some((c) => c.startsWith("solana:"))) || accounts[0];
      pubkey = standardAccount?.address || "";
      if (!pubkey) throw new Error(`No Solana account returned by ${adapter.name}.`);
    } else {
      const resp = await adapter.provider.connect();
      pubkey = resp?.publicKey?.toString?.() || adapter.provider.publicKey?.toString?.() || "";
      if (!pubkey) throw new Error(`Could not read public key from ${adapter.name}.`);
    }

    state.solanaAccount = pubkey;
    state.solanaProvider = adapter;

    // Step 1: Request one-time cryptographic nonce from backend
    setWalletModalStatus("Requesting sign-in challenge...");
    const nonceRes = await fetch("/api/v1/auth/nonce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: pubkey }),
    });
    const nonceData = await nonceRes.json();
    if (!nonceRes.ok || !nonceData.message) {
      throw new Error(nonceData.error || "Failed to get sign-in challenge");
    }

    // Step 2: Sign challenge with Solana wallet (0 gas)
    setWalletModalStatus(`Confirm free sign-in message in ${adapter.name} (0 gas)...`);
    const encodedMsg = new TextEncoder().encode(nonceData.message);
    let sigBytes;

    if (adapter.kind === "standard") {
      const signFeature = adapter.standardWallet.features["solana:signMessage"];
      if (!signFeature) throw new Error(`${adapter.name} does not support solana:signMessage.`);
      const outputs = await signFeature.signMessage({ account: standardAccount, message: encodedMsg });
      const first = Array.isArray(outputs) ? outputs[0] : outputs;
      sigBytes = first?.signature;
      if (!sigBytes) throw new Error("Wallet did not return a signature.");
    } else {
      if (typeof adapter.provider.signMessage !== "function") {
        throw new Error(`${adapter.name} does not support signMessage.`);
      }
      const signed = await adapter.provider.signMessage(encodedMsg, "utf8");
      sigBytes = signed?.signature ? signed.signature : signed;
    }

    const signatureBase64 = bytesToBase64(sigBytes);

    // Step 3: Verify Ed25519 signature & receive merchant session token
    setWalletModalStatus("Verifying Ed25519 signature...");
    const verifyRes = await fetch("/api/v1/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: pubkey, signatureBase64, message: nonceData.message }),
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.token) {
      throw new Error(verifyData.error || "Signature verification failed");
    }

    state.authToken = verifyData.token;
    state.authWallet = verifyData.wallet;
    sessionStorage.setItem("solify_auth_token", verifyData.token);

    updateAuthHeaderButton();
    closeSolanaWalletModal();
    await syncMerchantConsoleAuth();
  } catch (err) {
    setWalletModalStatus(err.message || "Wallet authentication cancelled", "error");
  }
}

function updateAuthHeaderButton() {
  const btn = $("connectWalletBtn");
  const chevron = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.7;"><polyline points="6 9 12 15 18 9"/></svg>`;
  if (state.authWallet) {
    btn.innerHTML = `<span class="dot-live"></span><span class="mono">${escapeHtml(shortAddr(state.authWallet))}</span>${chevron}`;
    $("walletMenuKind").textContent = "Solana Wallet Connected";
    $("walletMenuAddr").textContent = shortAddr(state.authWallet);
    $("walletMenuAddr").title = state.authWallet;
  } else if (state.evmAccount) {
    btn.innerHTML = `<span class="dot-live"></span><span class="mono">${escapeHtml(shortAddr(state.evmAccount))}</span>${chevron}`;
    $("walletMenuKind").textContent = "EVM Wallet Connected";
    $("walletMenuAddr").textContent = shortAddr(state.evmAccount);
    $("walletMenuAddr").title = state.evmAccount;
  } else {
    btn.textContent = "Connect Wallet";
    $("walletAccountMenu")?.classList.add("hidden");
  }
}

async function restoreSolanaAuthSession() {
  if (!state.authToken) {
    renderMerchantAuthGate(false);
    return;
  }
  try {
    const res = await fetch("/api/v1/auth/me", {
      headers: { Authorization: `Bearer ${state.authToken}` },
    });
    const data = await res.json();
    if (res.ok && data.authenticated && data.wallet) {
      state.authWallet = data.wallet;
      state.solanaAccount = data.wallet;
      updateAuthHeaderButton();
      await syncMerchantConsoleAuth();
      return;
    }
  } catch {
    // fall through
  }
  state.authToken = null;
  state.authWallet = null;
  sessionStorage.removeItem("solify_auth_token");
  renderMerchantAuthGate(false);
}

function renderMerchantAuthGate(isAuthed) {
  $("merchantAuthGate").classList.toggle("hidden", isAuthed);
  $("merchantConsoleUnlocked").classList.toggle("hidden", !isAuthed);
}

async function syncMerchantConsoleAuth() {
  if (!state.authToken || !state.authWallet) {
    renderMerchantAuthGate(false);
    return;
  }
  renderMerchantAuthGate(true);
  const settlementInput = $("merchantSettlementInput");
  if (settlementInput && !settlementInput.value.trim()) {
    settlementInput.value = state.authWallet;
  }
  await loadOwnedStores();
}

async function loadOwnedStores() {
  if (!state.authToken) return;
  const res = await fetch("/api/v1/merchants/mine", {
    headers: { Authorization: `Bearer ${state.authToken}` },
  });
  if (res.status === 401) {
    await signOutMerchant();
    return;
  }
  const data = await res.json();
  state.ownedStores = data.stores || [];

  const select = $("ownedStoreSelect");
  if (!state.ownedStores.length) {
    select.classList.add("hidden");
    $("noOwnedStoresBox").classList.remove("hidden");
    $("ownedStoreDetails").classList.add("hidden");
    return;
  }

  select.classList.remove("hidden");
  $("noOwnedStoresBox").classList.add("hidden");
  $("ownedStoreDetails").classList.remove("hidden");

  if (!state.ownedStores.some((s) => s.id === state.activeOwnedStoreId)) {
    state.activeOwnedStoreId = state.ownedStores[0].id;
  }

  select.innerHTML = state.ownedStores
    .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
    .join("");
  select.value = state.activeOwnedStoreId;
  state.revealSecret = false;
  renderActiveOwnedStore();
}

function switchMerchantSubTab(subName, opts = {}) {
  state.merchantSubTab = subName;
  document.querySelectorAll("[data-merchant-sub]").forEach((b) => {
    b.classList.toggle("active", b.dataset.merchantSub === subName);
  });
  ["overview", "orders", "links", "products", "webhooks", "create"].forEach((s) => {
    $(`merchant-sub-${s}`)?.classList.toggle("hidden", s !== subName);
  });
  if (!opts.skipHistory && !$("tab-merchant")?.classList.contains("hidden")) {
    const slug = MERCHANT_SUB_SLUGS[subName] || "/merchant";
    const subLabel = subName === "overview" ? "" : ` · ${subName.replace(/^./, (c) => c.toUpperCase())}`;
    syncUrlSlug(slug, `Merchant Console${subLabel} — Solify`, { ...opts, force: true });
  }
  if (typeof syncAllBeTabIndicators === "function") {
    requestAnimationFrame(syncAllBeTabIndicators);
  }
}

function renderOrdersTable(sessions) {
  const tbody = $("recentSessionsList");
  const pagBar = $("ordersPaginationBar");
  if (!tbody) return;
  const filtered = (sessions || []).filter((s) =>
    state.orderFilter === "all" ? true : s.status === state.orderFilter
  );

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--text-3);text-align:center;padding:24px;">No ${state.orderFilter === "all" ? "" : state.orderFilter + " "}orders for this store yet.</td></tr>`;
    pagBar?.classList.add("hidden");
    return;
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / state.ordersPerPage));
  state.ordersPage = Math.min(Math.max(1, state.ordersPage), totalPages);
  const startIdx = (state.ordersPage - 1) * state.ordersPerPage;
  const pageItems = filtered.slice(startIdx, startIdx + state.ordersPerPage);

  tbody.innerHTML = pageItems
    .map((s) => {
      const p = s.payment;
      const statusClass = s.status === "settled" || s.status === "submitted" ? "green" : "";
      const statusStyle =
        s.status === "expired"
          ? ' style="color:var(--danger);border-color:rgba(239,68,68,0.3);background:rgba(239,68,68,0.08);"'
          : "";
      const routeCell = p
        ? `<div style="font-weight:500;">${escapeHtml(p.payChainName)} · ${escapeHtml(p.payTokenSymbol)}</div><div style="font-size:11px;color:var(--text-3);">${escapeHtml(p.routeLabel)}</div>`
        : s.status === "expired"
          ? `<span style="color:var(--text-3);">Expired (15m TTL)</span>`
          : `<span style="color:var(--text-3);">Awaiting payment</span>`;
      const actionCell = p?.explorerUrl
        ? `<a href="${escapeHtml(p.explorerUrl)}" target="_blank" rel="noreferrer" class="btn sm" style="text-decoration:none;">Tx ↗</a>`
        : s.status === "expired"
          ? `<span style="font-size:11.5px;color:var(--text-3);">Expired</span>`
          : `<a href="/checkout/${encodeURIComponent(s.id)}" class="btn sm" style="text-decoration:none;">Open ↗</a>`;
      return `
        <tr>
          <td>
            <div style="font-weight:600;">${escapeHtml(s.itemName)}</div>
            <div class="mono" style="font-size:11px;color:var(--text-3);">${escapeHtml(s.orderId || "—")}</div>
          </td>
          <td class="mono" style="color:var(--text-2);">${escapeHtml(s.id)}</td>
          <td class="mono num pos" style="font-weight:600;">$${Number(s.amountUsd).toFixed(2)} USDC</td>
          <td>${routeCell}</td>
          <td><span class="tag ${statusClass}"${statusStyle}>${escapeHtml(s.status)}</span></td>
          <td style="text-align:right;">${actionCell}</td>
        </tr>
      `;
    })
    .join("");

  if (pagBar) {
    pagBar.classList.remove("hidden");
    const endIdx = Math.min(startIdx + pageItems.length, total);
    $("ordersPageInfo").textContent = `Showing ${startIdx + 1}–${endIdx} of ${total}`;
    $("ordersPageNum").textContent = `${state.ordersPage} / ${totalPages}`;
    $("ordersPrevBtn").disabled = state.ordersPage <= 1;
    $("ordersNextBtn").disabled = state.ordersPage >= totalPages;
  }
}

const WH_PAGE_SIZE = 5;

function renderWebhookDeliveries(deliveries) {
  const whList = $("webhookDeliveriesList");
  const pagBar = $("whPaginationBar");
  if (!whList) return;
  const list = deliveries || [];
  if (!list.length) {
    whList.innerHTML = `<div style="color:var(--text-3);font-size:12px;">No webhook deliveries yet. Save an endpoint URL and click "Send Test Event".</div>`;
    pagBar?.classList.add("hidden");
    return;
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / WH_PAGE_SIZE));
  if (state.whPage > totalPages) state.whPage = totalPages;
  if (state.whPage < 1) state.whPage = 1;

  const startIdx = (state.whPage - 1) * WH_PAGE_SIZE;
  const pageItems = list.slice(startIdx, startIdx + WH_PAGE_SIZE);

  whList.innerHTML = pageItems
    .map(
      (d) => `
        <div class="timeline-step" style="justify-content:space-between;align-items:center;">
          <div style="min-width:0;">
            <div class="step-title mono" style="font-size:12px;">
              ${escapeHtml(d.event)}
              <span class="tag ${d.ok ? "green" : ""}" style="${d.ok ? "" : "color:var(--danger);border-color:rgba(239,68,68,0.3);"}">${d.ok ? `HTTP ${d.statusCode}` : escapeHtml(d.error || "Failed")}</span>
            </div>
            <div class="step-desc mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${escapeHtml(d.url)} · ${d.attempts}x · ${d.durationMs}ms · ${new Date(d.createdAt).toLocaleTimeString()}
            </div>
          </div>
        </div>
      `
    )
    .join("");

  if (pagBar) {
    if (total > WH_PAGE_SIZE) {
      pagBar.classList.remove("hidden");
      const endIdx = Math.min(startIdx + pageItems.length, total);
      $("whPageInfo").textContent = `Showing ${startIdx + 1}–${endIdx} of ${total}`;
      $("whPageNum").textContent = `${state.whPage} / ${totalPages}`;
      $("whPrevBtn").disabled = state.whPage <= 1;
      $("whNextBtn").disabled = state.whPage >= totalPages;
    } else {
      pagBar.classList.add("hidden");
    }
  }
}

function renderActiveOwnedStore() {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store) return;

  $("statOrders").textContent = store.stats.paidOrders;
  $("statUsdc").textContent = `$${store.stats.totalSettledUsdc.toFixed(2)}`;
  $("statSessions").textContent = store.stats.totalSessions;
  if ($("ordersCountBadge")) $("ordersCountBadge").textContent = String((store.sessions || []).length);
  if ($("linksCountBadge")) $("linksCountBadge").textContent = String((store.paymentLinks || []).length);
  if ($("productsCountBadge")) $("productsCountBadge").textContent = String((store.products || []).length);
  if ($("webhooksCountBadge")) $("webhooksCountBadge").textContent = String((store.webhookDeliveries || []).length);
  if ($("webhookUrlInput")) $("webhookUrlInput").value = store.webhookUrl || "";
  if ($("webhookSaveStatus")) $("webhookSaveStatus").textContent = "";

  renderWebhookDeliveries(store.webhookDeliveries || []);
  $("activePubKey").textContent = store.publishableKey;
  $("activeSecKey").textContent = state.revealSecret
    ? store.secretKey
    : `${store.secretKey.slice(0, 14)}${"•".repeat(20)}`;
  $("toggleSecretBtn").textContent = state.revealSecret ? "Hide" : "Reveal";

  // Keep Docs tab snippets synced & syntax-highlighted with this merchant's real API key & product
  const origin = window.location.origin;
  const sampleProdId = store.products?.[0]?.id || "prod_YOUR_PRODUCT_ID";
  setHighlightedCode(
    "embedHtmlCode",
    `<script src="${origin}/embed.js"></script>\n\n<!-- Option A: Unlimited ad-hoc checkout -->\n<button\n  data-solify-key="${store.publishableKey}"\n  data-amount="25"\n  data-item="${store.name} Order"\n  data-chain="1"\n>\n  Pay with Any Crypto\n</button>\n\n<!-- Option B: Stock-tracked product (auto-reserves 15m, blocks if sold out) -->\n<button\n  data-solify-key="${store.publishableKey}"\n  data-solify-product="${sampleProdId}"\n  data-quantity="1"\n>\n  Buy Limited Item\n</button>`,
    "html"
  );
  setHighlightedCode(
    "embedCurlCode",
    `# 1. Create a checkout session (ad-hoc unlimited)\ncurl -X POST ${origin}/api/v1/checkout/sessions \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${store.secretKey}" \\\n  -d '{"amountUsd": 49.00, "itemName": "${store.name} Plan", "orderId": "ORD-991", "metadata": {"sku": "PLAN-PRO"}}'\n\n# 2. Optional: Create a stock-tracked product (omit stock or set null for unlimited)\ncurl -X POST ${origin}/api/v1/products \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${store.secretKey}" \\\n  -d '{"name": "Limited Drop", "amountUsd": 45, "stock": 25, "sku": "DROP-01", "maxPerOrder": 5}'\n\n# 3. Checkout using productId (reserves stock for 15m; returns 409 if sold out)\ncurl -X POST ${origin}/api/v1/checkout/sessions \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${store.publishableKey}" \\\n  -d '{"productId": "${sampleProdId}", "quantity": 1, "orderId": "ORD-992"}'\n\n# 4. Restock (+10) or switch to unlimited (stock: null)\ncurl -X PATCH ${origin}/api/v1/products/${sampleProdId} \\\n  -H "Content-Type: application/json" \\\n  -H "x-api-key: ${store.secretKey}" \\\n  -d '{"stockDelta": 10}'`,
    "bash"
  );
  setHighlightedCode(
    "embedReactCode",
    `// 1. Add <script src="${origin}/embed.js" /> in layout\n// 2. Check live stock (optional) & open Solify Checkout modal:\nexport function PayButton() {\n  const handlePay = async () => {\n    const prod = await window.Solify.getProduct("${sampleProdId}");\n    if (!prod.inStock) return alert("Sold out!");\n\n    window.Solify.openCheckout({\n      apiKey: "${store.publishableKey}",\n      productId: "${sampleProdId}", // or pass amountUsd + itemName\n      quantity: 1,\n      metadata: { cartId: "cart_101" },\n      defaultChainId: 1,\n      onSettled: ({ sessionId, txHash, amountUsd }) => {\n        console.log("Solana USDC settled:", sessionId, amountUsd, txHash);\n      },\n      onExpired: ({ sessionId }) => {\n        console.log("15m session expired (stock released):", sessionId);\n      },\n    });\n  };\n  return <button onClick={handlePay}>Pay with Any Crypto</button>;\n}`,
    "js"
  );

  const linksList = $("paymentLinksList");
  if (linksList) {
    linksList.innerHTML = (store.paymentLinks || []).length
      ? store.paymentLinks
        .map(
          (l) => `
            <div class="timeline-step" style="justify-content:space-between;align-items:center;">
              <div style="min-width:0;">
                <div class="step-title">${escapeHtml(l.title)} <span class="mono" style="color:var(--accent);">$${l.amountUsd.toFixed(2)} USDC</span></div>
                <div class="step-desc mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(l.url)}</div>
              </div>
              <div class="row" style="flex-shrink:0;">
                <button type="button" class="btn sm" data-copy-link="${escapeHtml(l.url)}">Copy</button>
                <a href="/pay/${encodeURIComponent(l.id)}" class="btn sm" style="text-decoration:none;">Open ↗</a>
              </div>
            </div>
          `
        )
        .join("")
      : `<div style="color:var(--text-3);font-size:12px;">No 1-Link Payment URLs yet. Create one on the left!</div>`;

    linksList.querySelectorAll("[data-copy-link]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.dataset.copyLink);
        btn.textContent = "Copied";
        setTimeout(() => (btn.textContent = "Copy"), 1400);
      });
    });
  }

  const productsList = $("productsInventoryList");
  if (productsList) {
    const products = store.products || [];
    productsList.innerHTML = products.length
      ? products
        .map((p) => {
          const isUnlimited = p.stock === null;
          const isSoldOut = !isUnlimited && (p.availableStock ?? 0) <= 0;
          const stockTag = isUnlimited
            ? `<span class="tag">Unlimited</span>`
            : isSoldOut
              ? `<span class="tag" style="color:var(--danger);border-color:rgba(239,68,68,0.35);">Sold Out</span>`
              : `<span class="tag green">${p.availableStock} / ${p.stock} left</span>`;
          const embedSnippet = `<button data-solify-key="${store.publishableKey}" data-solify-product="${p.id}" data-quantity="1">Buy ${p.name}</button>`;
          return `
            <div class="timeline-step" style="justify-content:space-between;align-items:center;gap:10px;">
              <div style="min-width:0;">
                <div class="step-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span>${escapeHtml(p.name)}</span>
                  <span class="mono" style="color:var(--accent);">$${Number(p.amountUsd).toFixed(2)}</span>
                  ${stockTag}
                </div>
                <div class="step-desc mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  ${escapeHtml(p.id)}${p.sku ? ` · SKU: ${escapeHtml(p.sku)}` : ""} · Sold: ${p.soldCount || 0} · Reserved: ${p.reservedCount || 0}
                </div>
              </div>
              <div class="row" style="flex-shrink:0;gap:4px;">
                ${!isUnlimited ? `<button type="button" class="btn sm" data-restock-prod="${escapeHtml(p.id)}" title="Add 10 stock">+10</button>` : ""}
                <button type="button" class="btn sm" data-copy-prod-embed="${escapeHtml(embedSnippet)}">Copy Embed</button>
              </div>
            </div>
          `;
        })
        .join("")
      : `<div style="color:var(--text-3);font-size:12px;">No products yet. Create one on the left!</div>`;

    productsList.querySelectorAll("[data-copy-prod-embed]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(btn.dataset.copyProdEmbed);
        btn.textContent = "Copied";
        setTimeout(() => (btn.textContent = "Copy Embed"), 1400);
      });
    });

    productsList.querySelectorAll("[data-restock-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!state.authToken) return;
        btn.disabled = true;
        try {
          const res = await fetch(`/api/v1/products/${encodeURIComponent(btn.dataset.restockProd)}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${state.authToken}`,
            },
            body: JSON.stringify({ stockDelta: 10 }),
          });
          if (res.ok) await loadOwnedStores();
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  renderOrdersTable(store.sessions || []);
}

async function signOutMerchant() {
  if (state.authToken) {
    await fetch("/api/v1/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${state.authToken}` },
    }).catch(() => { });
  }
  state.authToken = null;
  state.authWallet = null;
  state.ownedStores = [];
  state.activeOwnedStoreId = null;
  sessionStorage.removeItem("solify_auth_token");
  updateAuthHeaderButton();
  renderMerchantAuthGate(false);
}

async function disconnectAllWallets() {
  $("walletAccountMenu")?.classList.add("hidden");
  try {
    if (state.solanaProvider?.kind === "standard") {
      await state.solanaProvider.standardWallet?.features?.["standard:disconnect"]?.disconnect?.();
    } else if (state.solanaProvider?.provider?.disconnect) {
      await state.solanaProvider.provider.disconnect();
    }
  } catch {
    // ignore wallet extension disconnect errors
  }
  state.evmAccount = null;
  state.solanaAccount = null;
  state.solanaProvider = null;
  await signOutMerchant();
}

async function connectWallet() {
  // If a wallet is already connected, toggle the connected account dropdown (Copy / Switch / Disconnect)
  if (state.authWallet || state.evmAccount) {
    $("walletAccountMenu").classList.toggle("hidden");
    return;
  }
  const onMerchantTab = !$("tab-merchant").classList.contains("hidden");
  // Always show the wallet selector modal instead of auto-popping MetaMask
  openSolanaWalletModal(!onMerchantTab);
}

function setPayModalStatus(msg, type = "") {
  const el = $("payModalStatus");
  if (!el) return;
  if (!msg) {
    el.classList.add("hidden");
    return;
  }
  el.textContent = msg;
  el.className = `alert ${type}`;
  el.classList.remove("hidden");
}

function stopQuoteCountdown() {
  if (state.quoteTimerId) {
    clearInterval(state.quoteTimerId);
    state.quoteTimerId = null;
  }
}

function renderQuoteCountdown() {
  const sec = Math.max(0, state.quoteSecondsLeft);
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  $("payTimerText").textContent = `${mm}:${ss}`;

  const pct = (sec / QUOTE_LOCK_SECONDS) * 100;
  const bar = $("payTimerBar");
  bar.style.width = `${pct}%`;
  bar.classList.remove("warn", "expired");

  if (sec === 0) {
    bar.classList.add("expired");
    $("payTimerLabel").textContent = "Quote rate expired — refresh to lock new rate";
    $("payTimerText").style.color = "var(--danger)";
    $("confirmWalletPayBtn").disabled = true;
    $("confirmWalletPayBtn").textContent = "Rate Expired";
    $("refreshExpiredRateBtn").classList.remove("hidden");
  } else if (sec <= 15) {
    bar.classList.add("warn");
    $("payTimerLabel").textContent = "Quote rate expiring soon";
    $("payTimerText").style.color = "var(--warn)";
  } else {
    $("payTimerLabel").textContent = "Guaranteed ZipZap quote rate expires in";
    $("payTimerText").style.color = "var(--accent)";
  }
}

function startQuoteCountdown() {
  stopQuoteCountdown();
  const elapsed = state.quoteLockedAt ? Math.floor((Date.now() - state.quoteLockedAt) / 1000) : 0;
  state.quoteSecondsLeft = Math.max(0, QUOTE_LOCK_SECONDS - elapsed);
  if (state.quoteSecondsLeft === 0) state.quoteSecondsLeft = QUOTE_LOCK_SECONDS;

  $("confirmWalletPayBtn").disabled = false;
  $("confirmWalletPayBtn").textContent = "Approve & Pay in Wallet";
  $("refreshExpiredRateBtn").classList.add("hidden");
  renderQuoteCountdown();

  state.quoteTimerId = setInterval(() => {
    state.quoteSecondsLeft -= 1;
    renderQuoteCountdown();
    if (state.quoteSecondsLeft <= 0) {
      stopQuoteCountdown();
    }
  }, 1000);
}

function populatePaymentInvoiceModal(q, payDisplay) {
  $("payModalSubtitle").textContent = `${q.routeLabel} · ETA ${q.estimatedDurationText}`;
  $("invPayChain").textContent = `You Pay (${q.payChain.name})`;
  $("invPayAmt").textContent = payDisplay;
  const cgPrice = q.coingecko?.priceUsd ? `1 ${q.payToken.symbol} ≈ ${fmtUsd(q.coingecko.priceUsd)}` : `Route via ZipZap SDK`;
  $("invRateText").textContent = cgPrice;
  $("invSettleAmt").textContent = `${q.settlement.expectedUsdcFormatted} USDC`;

  $("payModalSteps").innerHTML = (q.steps || [])
    .map(
      (s) => `
      <div class="timeline-step">
        <div class="step-index">${s.stepNumber}</div>
        <div>
          <div class="step-title">${escapeHtml(s.title)}<span class="step-proto">${escapeHtml(s.protocol)}</span></div>
          <div class="step-desc">${escapeHtml(s.detail)}</div>
        </div>
      </div>
    `
    )
    .join("");
}

function openPaymentInvoiceModal() {
  const q = state.activeQuote;
  if (!q) return;
  const payNum = Number(q.estimatedPayAmountFormatted);
  const payDisplay = `${Number.isFinite(payNum) ? payNum.toFixed(payNum < 1 ? 5 : 3) : q.estimatedPayAmountFormatted} ${q.payToken.symbol}`;
  setPayModalStatus("");
  switchPayMethod("wallet");
  populatePaymentInvoiceModal(q, payDisplay);
  updateQrAndCopyPanel(q, payDisplay);
  $("paymentInvoiceModal").classList.remove("hidden");
  startQuoteCountdown();
}

function closePaymentInvoiceModal() {
  stopQuoteCountdown();
  $("paymentInvoiceModal").classList.add("hidden");
}

async function handlePrimaryAction() {
  if (!state.activeQuote) {
    await requestQuote();
    return;
  }
  // Open the single time-locked Payment Invoice Modal (Wallet / QR / Copy)
  openPaymentInvoiceModal();
}

async function executeWalletPayment() {
  const q = state.activeQuote;
  if (!q) return;
  if (state.quoteSecondsLeft <= 0) {
    setPayModalStatus("Rate expired. Click Refresh Rate to lock a fresh ZipZap quote.", "warn");
    return;
  }
  try {
    $("confirmWalletPayBtn").disabled = true;
    if (q.execution.vm === "evm") {
      if (!state.evmAccount) {
        if (!window.ethereum) throw new Error("No EVM wallet detected. Use Scan QR Code or Copy/Mobile tab.");
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        state.evmAccount = accounts[0];
        updateAuthHeaderButton();
      }
      if (!state.evmAccount) return;

      const chainHex = "0x" + q.payChain.chainId.toString(16);
      try {
        await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
      } catch {
        // wallet may already be on network
      }

      if (q.execution.preSwap?.transaction?.to) {
        if (q.execution.preSwap.approvalTx) {
          setPayModalStatus(`Step 1: Approve ${q.payToken.symbol} for ${q.execution.preSwap.dexLabel}...`);
          await window.ethereum.request({
            method: "eth_sendTransaction",
            params: [{
              from: state.evmAccount,
              to: q.execution.preSwap.approvalTx.to,
              data: q.execution.preSwap.approvalTx.data,
              value: "0x" + BigInt(q.execution.preSwap.approvalTx.value || "0").toString(16),
            }],
          });
          await new Promise((r) => setTimeout(r, 2500));
        }
        setPayModalStatus(`Pre-swap: Converting ${q.payToken.symbol} to ${q.execution.preSwap.bridgeTokenSymbol}...`);
        await window.ethereum.request({
          method: "eth_sendTransaction",
          params: [{
            from: state.evmAccount,
            to: q.execution.preSwap.transaction.to,
            data: q.execution.preSwap.transaction.data,
            value: "0x" + BigInt(q.execution.preSwap.transaction.value || "0").toString(16),
          }],
        });
        await new Promise((r) => setTimeout(r, 3500));
      }

      if (q.execution.approvalTx) {
        setPayModalStatus("Confirm token approval in your wallet...");
        await window.ethereum.request({
          method: "eth_sendTransaction",
          params: [{
            from: state.evmAccount,
            to: q.execution.approvalTx.to,
            data: q.execution.approvalTx.data,
            value: "0x" + BigInt(q.execution.approvalTx.value || "0").toString(16),
          }],
        });
        await new Promise((r) => setTimeout(r, 2500));
      }

      if (!q.execution.evmTransaction?.to) {
        throw new Error("Click Refresh Rate after connecting your wallet to generate final transaction calldata.");
      }

      setPayModalStatus("Confirm bridge transaction in your wallet to settle Solana USDC...");
      const txHash = await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [{
          from: state.evmAccount,
          to: q.execution.evmTransaction.to,
          data: q.execution.evmTransaction.data,
          value: "0x" + BigInt(q.execution.evmTransaction.value || "0").toString(16),
        }],
      });

      await fetch(`/api/v1/checkout/sessions/${encodeURIComponent(state.session.id)}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payChainId: q.payChain.chainId,
          payChainName: q.payChain.name,
          payTokenSymbol: q.payToken.symbol,
          payTokenAddress: q.payToken.address,
          payAmountFormatted: q.estimatedPayAmountFormatted,
          routeLabel: q.routeLabel,
          routeType: q.routeType,
          txHash,
          buyerAddress: state.evmAccount,
        }),
      });
      stopQuoteCountdown();
      setPayModalStatus(`Payment submitted (${shortAddr(txHash)}). Settling ${q.settlement.expectedUsdcFormatted} USDC to merchant on Solana.`, "ok");
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "solify:payment_submitted", sessionId: state.session.id, txHash }, "*");
      }
    } else {
      if (!state.solanaAccount) {
        closePaymentInvoiceModal();
        openSolanaWalletModal(false);
        return;
      }
      setPayModalStatus("Solana wallet connected. Click Refresh Rate or use the Solana Pay QR Code tab.", "ok");
    }
  } catch (err) {
    setPayModalStatus(err.message || "Payment cancelled", "error");
    if (state.quoteSecondsLeft > 0) $("confirmWalletPayBtn").disabled = false;
  }
}

function updateQrAndCopyPanel(q, payDisplay) {
  const checkoutUrl = `${window.location.origin}/checkout/${encodeURIComponent(state.session.id)}?chain=${q.payChain.chainId}`;
  const isSolana = q.payChain.vm === "solana";
  const isNativeToken =
    Boolean(q.payToken.isNative) ||
    /^0x(0{40}|e{40})$/i.test(q.payToken.address || "") ||
    q.payToken.address === "So11111111111111111111111111111111111111112" ||
    q.payToken.address === "11111111111111111111111111111111";

  const targetAddress = isSolana
    ? q.settlement.merchantWallet
    : q.execution.preSwap?.transaction?.to ||
    q.execution.evmTransaction?.to ||
    q.execution.hops?.[0]?.transactionRequest?.to ||
    "";

  // 1. Standard Wallet Payment URI QR (pre-fills recipient address, chain, token & exact amount)
  let qrPayload = checkoutUrl;
  if (isSolana) {
    const solAmt =
      q.routeType === "solana_direct_usdc"
        ? q.settlement.targetUsdcFormatted
        : q.estimatedPayAmountFormatted;
    const params = new URLSearchParams({
      amount: String(solAmt),
      label: state.session.merchantName,
      message: state.session.itemName,
    });
    if (!isNativeToken && q.payToken.address) {
      params.set("spl-token", q.payToken.address);
    }
    if (state.session?.solanaReference) {
      params.set("reference", state.session.solanaReference);
    }
    qrPayload = `solana:${targetAddress}?${params.toString()}`;
  } else if (targetAddress) {
    // EIP-681 standard supported by MetaMask, Trust Wallet, OKX, Rainbow, Coinbase Wallet
    if (isNativeToken) {
      qrPayload = `ethereum:${targetAddress}@${q.payChain.chainId}?value=${q.estimatedPayAmountAtomic}`;
    } else {
      qrPayload = `ethereum:${q.payToken.address}@${q.payChain.chainId}/transfer?address=${targetAddress}&uint256=${q.estimatedPayAmountAtomic}`;
    }
  }

  $("checkoutQrImg").src = `/api/v1/qr?text=${encodeURIComponent(qrPayload)}`;
  $("qrCaptionTitle").textContent = isSolana
    ? `Solana Pay QR (${q.payToken.symbol})`
    : `${q.payChain.name} Payment QR (${q.payToken.symbol})`;
  $("qrCaptionSub").textContent = isSolana
    ? `Scan with Phantom, Solflare, or Backpack to auto-fill recipient & exact ${payDisplay}.`
    : `Scan with MetaMask, Trust, OKX, or Rainbow to auto-fill address & exact ${payDisplay}.`;
  const previewEl = $("qrPayloadPreview");
  if (previewEl) {
    previewEl.textContent = targetAddress
      ? `${payDisplay}  →  ${shortAddr(targetAddress)}`
      : checkoutUrl;
    previewEl.title = qrPayload;
  }
}

function switchPayMethod(method) {
  document.querySelectorAll(".pay-method-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.payMethod === method);
  });
  $("payMethodWallet").classList.toggle("hidden", method !== "wallet");
  $("payMethodQr").classList.toggle("hidden", method !== "qr");
}

// Event bindings
document.querySelectorAll(".nav-btn").forEach((b) => {
  b.addEventListener("click", () => switchTab(b.dataset.tab));
});
$("heroLaunchMerchantBtn")?.addEventListener("click", () => switchTab("merchant"));
$("heroTryDemoBtn")?.addEventListener("click", () => window.open("/demo", "_blank", "noopener,noreferrer"));
$("footerEmbedBtn")?.addEventListener("click", () => switchTab("embed"));
$("footerMerchantBtn")?.addEventListener("click", () => switchTab("merchant"));
$("demoCreateOwnStoreBtn")?.addEventListener("click", () => switchTab("merchant"));
document.querySelector(".brand")?.addEventListener("click", (e) => {
  e.preventDefault();
  switchTab("home");
});

$("chainDropdownTrigger").addEventListener("click", () => {
  const menu = $("chainDropdownMenu");
  menu.classList.toggle("hidden");
  if (!menu.classList.contains("hidden")) $("chainSearchInput").focus();
});

document.addEventListener("click", (e) => {
  if (!$("chainDropdownWrap").contains(e.target)) {
    $("chainDropdownMenu").classList.add("hidden");
  }
  if ($("walletMenuWrap") && !$("walletMenuWrap").contains(e.target)) {
    $("walletAccountMenu")?.classList.add("hidden");
  }
});

$("walletCopyAddrBtn")?.addEventListener("click", async () => {
  const addr = state.authWallet || state.evmAccount;
  if (!addr) return;
  await navigator.clipboard.writeText(addr);
  $("walletCopyAddrBtn").textContent = "Copied!";
  setTimeout(() => ($("walletCopyAddrBtn").textContent = "Copy Address"), 1400);
});

$("walletSwitchBtn")?.addEventListener("click", () => {
  $("walletAccountMenu")?.classList.add("hidden");
  const onMerchantTab = !$("tab-merchant").classList.contains("hidden");
  openSolanaWalletModal(!onMerchantTab);
});

$("walletDisconnectBtn")?.addEventListener("click", disconnectAllWallets);

$("chainSearchInput").addEventListener("input", (e) => renderChainDropdown(e.target.value));
$("searchTokenBtn").addEventListener("click", searchCoinGeckoTokens);
$("tokenSearchInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    searchCoinGeckoTokens();
  }
});

$("primaryActionBtn").addEventListener("click", handlePrimaryAction);
$("copySessionLinkBtn")?.addEventListener("click", async () => {
  if (!state.session) return;
  const link = state.paymentLinkId
    ? `${window.location.origin}/pay/${encodeURIComponent(state.paymentLinkId)}/${encodeURIComponent(state.session.id)}`
    : `${window.location.origin}/checkout/${encodeURIComponent(state.session.id)}`;
  await navigator.clipboard.writeText(link);
  $("copySessionLinkBtn").textContent = "Copied!";
  setTimeout(() => ($("copySessionLinkBtn").textContent = "Copy 15m Link"), 1400);
});
$("restartExpiredSessionBtn")?.addEventListener("click", async () => {
  if (state.paymentLinkId) {
    window.location.href = `/pay/${encodeURIComponent(state.paymentLinkId)}`;
    return;
  }
  if (window.location.pathname.startsWith("/pay/")) {
    window.location.reload();
    return;
  }
  if (window.location.pathname.startsWith("/checkout/")) {
    window.location.href = "/";
    return;
  }
  const res = await fetch("/api/v1/checkout/sessions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": "pk_solify_demo_hackathon_2026",
    },
    body: JSON.stringify({
      amountUsd: 25,
      itemName: "Demo Order — Pro Developer License",
      orderId: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
    }),
  });
  const data = await res.json();
  if (res.ok && data.session) {
    state.session = data.session;
    state.activeQuote = null;
    renderSessionHeader();
    startAutoRefresh();
    await requestQuote();
  }
});
$("confirmWalletPayBtn").addEventListener("click", executeWalletPayment);
$("closePayModalBtn").addEventListener("click", closePaymentInvoiceModal);
$("paymentInvoiceModal").addEventListener("click", (e) => {
  if (e.target === $("paymentInvoiceModal")) closePaymentInvoiceModal();
});
$("refreshExpiredRateBtn").addEventListener("click", async () => {
  setPayModalStatus("Refreshing live rate from ZipZap SDK...");
  await requestQuote();
  setPayModalStatus("Fresh rate locked for 60 seconds.", "ok");
});
$("refreshQuoteBtn").addEventListener("click", requestQuote);
$("connectWalletBtn").addEventListener("click", connectWallet);
$("openSolanaGateBtn").addEventListener("click", () => openSolanaWalletModal(false));
$("closeWalletModalBtn").addEventListener("click", closeSolanaWalletModal);
$("solanaWalletModal").addEventListener("click", (e) => {
  if (e.target === $("solanaWalletModal")) closeSolanaWalletModal();
});
$("merchantSignOutBtn")?.addEventListener("click", signOutMerchant);

document.querySelectorAll("[data-merchant-sub]").forEach((b) => {
  b.addEventListener("click", () => switchMerchantSubTab(b.dataset.merchantSub));
});

$("emptyCreateStoreBtn")?.addEventListener("click", () => switchMerchantSubTab("create"));

document.querySelectorAll("[data-order-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.orderFilter = btn.dataset.orderFilter;
    state.ordersPage = 1;
    document.querySelectorAll("[data-order-filter]").forEach((b) => {
      b.classList.toggle("active", b.dataset.orderFilter === state.orderFilter);
    });
    const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
    renderOrdersTable(store?.sessions || []);
  });
});

$("ordersPrevBtn")?.addEventListener("click", () => {
  if (state.ordersPage > 1) {
    state.ordersPage -= 1;
    const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
    renderOrdersTable(store?.sessions || []);
  }
});

$("ordersNextBtn")?.addEventListener("click", () => {
  state.ordersPage += 1;
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  renderOrdersTable(store?.sessions || []);
});

$("ownedStoreSelect").addEventListener("change", (e) => {
  state.activeOwnedStoreId = e.target.value;
  state.ordersPage = 1;
  state.revealSecret = false;
  renderActiveOwnedStore();
});

$("toggleSecretBtn").addEventListener("click", () => {
  state.revealSecret = !state.revealSecret;
  renderActiveOwnedStore();
});

$("copySecretBtn").addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store) return;
  await navigator.clipboard.writeText(store.secretKey);
  $("copySecretBtn").textContent = "Copied";
  setTimeout(() => ($("copySecretBtn").textContent = "Copy"), 1400);
});

$("rotateKeysBtn").addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store || !state.authToken) return;
  if (!confirm(`Rotate API keys for "${store.name}"? Old keys will stop working immediately.`)) return;
  const res = await fetch(`/api/v1/merchants/${encodeURIComponent(store.id)}/rotate-keys`, {
    method: "POST",
    headers: { Authorization: `Bearer ${state.authToken}` },
  });
  if (res.ok) {
    await loadOwnedStores();
  }
});

$("saveWebhookBtn")?.addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store || !state.authToken) return;
  const statusEl = $("webhookSaveStatus");
  const webhookUrl = $("webhookUrlInput").value.trim();
  statusEl.textContent = "Saving...";
  const res = await fetch(`/api/v1/merchants/${encodeURIComponent(store.id)}/webhook`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.authToken}`,
    },
    body: JSON.stringify({ webhookUrl }),
  });
  const data = await res.json();
  if (res.ok) {
    await loadOwnedStores();
    if ($("webhookSaveStatus")) $("webhookSaveStatus").textContent = webhookUrl ? "Webhook URL saved." : "Webhook URL cleared.";
  } else {
    statusEl.textContent = data.error || "Failed to save webhook URL";
  }
});

$("testWebhookBtn")?.addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store || !state.authToken) return;
  const statusEl = $("webhookSaveStatus");
  statusEl.textContent = "Sending signed test event...";
  const res = await fetch(`/api/v1/merchants/${encodeURIComponent(store.id)}/webhooks/test`, {
    method: "POST",
    headers: { Authorization: `Bearer ${state.authToken}` },
  });
  const data = await res.json();
  if (res.ok && data.delivery) {
    await loadOwnedStores();
    if ($("webhookSaveStatus")) {
      $("webhookSaveStatus").textContent = data.delivery.ok
        ? `Delivered (HTTP ${data.delivery.statusCode}, ${data.delivery.durationMs}ms)`
        : `Failed: ${data.delivery.error || "Check endpoint"}`;
    }
  } else {
    statusEl.textContent = data.error || "Could not send test webhook";
  }
});

$("quickCreateSessionBtn").addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store || !state.authToken) return;
  const res = await fetch("/api/v1/payment-links", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.authToken}`,
    },
    body: JSON.stringify({
      merchantId: store.id,
      title: $("quickItemName").value.trim() || "Order",
      amountUsd: Number($("quickAmountUsd").value || 25),
    }),
  });
  const data = await res.json();
  if (res.ok && data.paymentLink) {
    await loadOwnedStores();
  }
});

$("createProductBtn")?.addEventListener("click", async () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store || !state.authToken) return;
  const statusEl = $("productFormStatus");
  const name = $("prodNameInput").value.trim();
  const amountUsd = Number($("prodAmountInput").value);
  const rawStock = $("prodStockInput").value.trim();
  const sku = $("prodSkuInput").value.trim();
  const rawMax = $("prodMaxPerOrderInput").value.trim();

  if (!name || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    if (statusEl) {
      statusEl.textContent = "Enter a product name and valid USD price.";
      statusEl.className = "alert error";
      statusEl.classList.remove("hidden");
    }
    return;
  }

  const body = {
    merchantId: store.id,
    name,
    amountUsd,
    stock: rawStock === "" ? null : Number(rawStock),
    sku: sku || undefined,
    maxPerOrder: rawMax === "" ? undefined : Number(rawMax),
  };

  const res = await fetch("/api/v1/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.authToken}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    if (statusEl) {
      statusEl.textContent = data.error || "Failed to create product";
      statusEl.className = "alert error";
      statusEl.classList.remove("hidden");
    }
    return;
  }
  $("prodNameInput").value = "";
  $("prodStockInput").value = "";
  $("prodSkuInput").value = "";
  $("prodMaxPerOrderInput").value = "";
  if (statusEl) {
    statusEl.textContent = `Created "${data.product.name}" (${data.product.id})`;
    statusEl.className = "alert ok";
    statusEl.classList.remove("hidden");
  }
  await loadOwnedStores();
});

$("createMerchantForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("merchantFormError").classList.add("hidden");
  if (!state.authToken) {
    openSolanaWalletModal();
    return;
  }
  const body = Object.fromEntries(new FormData(e.target).entries());
  const res = await fetch("/api/v1/merchants", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.authToken}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    $("merchantFormError").textContent = data.error || "Could not create store";
    $("merchantFormError").classList.remove("hidden");
    return;
  }
  e.target.reset();
  if (state.authWallet) $("merchantSettlementInput").value = state.authWallet;
  state.activeOwnedStoreId = data.merchant.id;
  await loadOwnedStores();
  switchMerchantSubTab("overview");
});

document.querySelectorAll(".pay-method-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchPayMethod(btn.dataset.payMethod));
});

function switchDocsSnippetTab(active, opts = {}) {
  state.docsSnippetTab = active || "html";
  document.querySelectorAll("[data-snippet-tab]").forEach((b) => {
    b.classList.toggle("primary", b.dataset.snippetTab === state.docsSnippetTab);
  });
  ["html", "react", "api", "webhooks"].forEach((t) => {
    $(`snippet-${t}`)?.classList.toggle("hidden", t !== state.docsSnippetTab);
  });
  if (!opts.skipHistory && !$("tab-embed")?.classList.contains("hidden")) {
    const slug = DOCS_TAB_SLUGS[state.docsSnippetTab] || "/docs";
    const tabLabel = state.docsSnippetTab === "html" ? "" : ` · ${state.docsSnippetTab.toUpperCase()}`;
    syncUrlSlug(slug, `Docs${tabLabel} — Solify`, { ...opts, force: true });
  }
  if (typeof syncAllBeTabIndicators === "function") {
    requestAnimationFrame(syncAllBeTabIndicators);
  }
}

document.querySelectorAll("[data-snippet-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchDocsSnippetTab(btn.dataset.snippetTab));
});

window.addEventListener("popstate", () => {
  if (window.location.pathname.startsWith("/checkout/") || window.location.pathname.startsWith("/pay/")) {
    window.location.reload();
    return;
  }
  const route = resolveRouteFromPath(window.location.pathname);
  switchMerchantSubTab(route.merchantSub, { skipHistory: true });
  switchDocsSnippetTab(route.docsTab, { skipHistory: true });
  switchTab(route.tab, { skipHistory: true });
});

document.querySelectorAll("[data-copy-target]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const target = $(btn.dataset.copyTarget);
    if (!target) return;
    await navigator.clipboard.writeText(target.textContent);
    const orig = btn.textContent;
    btn.textContent = "Copied";
    btn.classList.remove("be-state-flash");
    void btn.offsetWidth;
    btn.classList.add("be-state-flash");
    beToast("Copied to clipboard");
    setTimeout(() => (btn.textContent = orig), 1400);
  });
});

// --- beUI Interactive Motion Primitives (beui.dev) ---
function beToast(message, variant = "ok") {
  const stack = $("beToastStack");
  if (!stack || !message) return;
  const item = document.createElement("div");
  item.className = `be-toast ${variant}`;
  item.innerHTML = `<span class="be-toast-dot"></span><span>${escapeHtml(message)}</span>`;
  stack.appendChild(item);
  while (stack.children.length > 4) {
    stack.firstElementChild?.remove();
  }
  setTimeout(() => {
    item.classList.add("leaving");
    setTimeout(() => item.remove(), 220);
  }, 2400);
}

const beTabSyncers = [];
function syncAllBeTabIndicators() {
  for (const fn of beTabSyncers) fn();
}

function attachBeTabIndicator(container, activeSelector) {
  if (!container) return;
  container.classList.add("be-tabs-host");
  const pill = document.createElement("span");
  pill.className = "be-tabs-indicator";
  pill.setAttribute("aria-hidden", "true");
  container.prepend(pill);

  const update = () => {
    const active = container.querySelector(activeSelector);
    if (!active || container.offsetParent === null) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.height = `${active.offsetHeight}px`;
    pill.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    pill.style.opacity = "1";
  };

  beTabSyncers.push(update);
  container.addEventListener("click", () => requestAnimationFrame(update));
  requestAnimationFrame(update);
}

function initBeUiComponents() {
  // 1. Spring-gliding tab indicators across all 4 tab bars
  attachBeTabIndicator(document.querySelector(".nav"), ".nav-btn.active");
  attachBeTabIndicator(document.querySelector(".subnav > .row"), ".subnav-btn.active");
  attachBeTabIndicator(document.querySelector(".code-tabs"), "[data-snippet-tab].primary");
  attachBeTabIndicator(document.querySelector(".pay-method-tabs"), ".pay-method-btn.active");
  window.addEventListener("resize", () => requestAnimationFrame(syncAllBeTabIndicators));

  // 2. beUI Tilt Cards with cursor-tracked spotlight glare (desktop hover only)
  const canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (canHover && !reducedMotion) {
    document.querySelectorAll(".be-tilt-card, .benefit-card").forEach((card) => {
      card.classList.add("be-tilt-card");
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        const rx = (0.5 - py) * 4.5;
        const ry = (px - 0.5) * 4.5;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });
  }
}

$("ltPrevBtn")?.addEventListener("click", () => {
  if (state.ltPage > 1) {
    state.ltPage -= 1;
    renderLongTailTable(null, false);
  }
});

$("ltNextBtn")?.addEventListener("click", () => {
  const totalPages = Math.max(1, Math.ceil((state.ltTokens || []).length / LT_PAGE_SIZE));
  if (state.ltPage < totalPages) {
    state.ltPage += 1;
    renderLongTailTable(null, false);
  }
});

$("whPrevBtn")?.addEventListener("click", () => {
  if (state.whPage > 1) {
    state.whPage -= 1;
    const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
    if (store) renderWebhookDeliveries(store.webhookDeliveries || []);
  }
});

$("whNextBtn")?.addEventListener("click", () => {
  const store = state.ownedStores.find((s) => s.id === state.activeOwnedStoreId);
  if (!store) return;
  const totalPages = Math.max(1, Math.ceil((store.webhookDeliveries || []).length / WH_PAGE_SIZE));
  if (state.whPage < totalPages) {
    state.whPage += 1;
    renderWebhookDeliveries(store.webhookDeliveries || []);
  }
});

(async () => {
  const isEmbed = window.location.search.includes("embed=1");
  applyAllCodeHighlights();
  initBeUiComponents();
  try {
    const [initRes] = await Promise.all([
      initSession(),
      loadChains(),
      isEmbed ? Promise.resolve() : restoreSolanaAuthSession(),
    ]);
    if (initRes?.autoQuote) {
      await requestQuote();
    }
  } finally {
    document.documentElement.setAttribute("data-checkout-ready", "1");
    if (isEmbed && window.parent && window.parent !== window) {
      const mainEl = document.querySelector(".main");
      const h = mainEl ? Math.ceil(mainEl.getBoundingClientRect().height + 24) : document.body.scrollHeight;
      window.parent.postMessage({ type: "solify:resize", height: h }, "*");
      window.parent.postMessage({ type: "solify:ready" }, "*");
    }
  }
})();
