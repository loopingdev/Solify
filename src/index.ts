import cors from "cors";
import crypto from "node:crypto";
import express, { type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { z } from "zod";
import { config, SOLANA_CHAIN_ID, SOLANA_USDC_MINT } from "./config.js";
import { InventoryError, type MerchantStore, SolifyStoreDB } from "./db/store.js";
import { SolanaWalletAuth } from "./services/auth.js";
import { isValidSolanaWallet, SolifyPaymentService } from "./services/solify.js";
import { WebhookAndSettlementService } from "./services/webhooks.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../public");
const demoDir = path.resolve(__dirname, "../demo");

const app = express();
app.use(cors());
app.use(
  express.json({
    limit: "2mb",
    verify: (req: any, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  })
);

const db = new SolifyStoreDB();
const solify = new SolifyPaymentService();
const walletAuth = new SolanaWalletAuth();
const webhooks = new WebhookAndSettlementService(db, solify);

function dispatchWebhook(promise: Promise<unknown>): Promise<void> {
  // On Vercel serverless, await fast (<=1.8s) delivery before lambda exits;
  // on persistent servers (local/VPS), run in background so retries never block checkout responses!
  if (config.isVercel) {
    return promise.then(() => {}).catch(() => {});
  }
  promise.catch(() => {});
  return Promise.resolve();
}

// Sync Neon Postgres state before handling DB-backed routes & flush writes before serverless responses finish
const STATELESS_API_PREFIXES = [
  "/api/v1/chains",
  "/api/v1/tokens/",
  "/api/v1/coingecko/",
  "/api/v1/qr",
  "/api/v1/health",
];

app.use(["/api", "/pay", "/demo"], async (req, res, next) => {
  const fullPath = req.originalUrl || req.url || "";
  if (STATELESS_API_PREFIXES.some((p) => fullPath.startsWith(p))) {
    return next();
  }
  try {
    await db.syncFromNeon(config.isVercel);
    if (db.storageMode === "neon") {
      const origJson = res.json.bind(res);
      res.json = ((body: any) => {
        db.flush()
          .catch(() => { })
          .finally(() => origJson(body));
        return res;
      }) as typeof res.json;

      const origRedirect = res.redirect.bind(res);
      res.redirect = ((...args: any[]) => {
        db.flush()
          .catch(() => { })
          .finally(() => (origRedirect as any)(...args));
        return res;
      }) as typeof res.redirect;
    }
    next();
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Database sync failed" });
  }
});

function extractApiKey(req: Request): string {
  const header = req.header("x-api-key") || req.header("authorization") || "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return header.trim();
}

function getRequestBaseUrl(req: Request): string {
  const envBase = (process.env.PUBLIC_BASE_URL || "").trim().replace(/\/$/, "");
  if (envBase && !envBase.includes("localhost") && !envBase.includes("127.0.0.1")) {
    return envBase;
  }
  const proto = (req.header("x-forwarded-proto") || req.protocol || "http").split(",")[0].trim();
  const host = (req.header("x-forwarded-host") || req.header("host") || "").split(",")[0].trim();
  if (host) return `${proto}://${host}`;
  return config.publicBaseUrl;
}

// --- QR Code SVG Generator with Centered Solify Logo (High Error Correction) ---
app.get("/api/v1/qr", async (req: Request, res: Response) => {
  const text = typeof req.query.text === "string" ? req.query.text.trim() : "";
  if (!text || text.length > 600) {
    return res.status(400).json({ error: "Invalid QR payload" });
  }
  try {
    let svg = await QRCode.toString(text, {
      type: "svg",
      errorCorrectionLevel: "H",
      margin: 2,
      width: 220,
      color: { dark: "#09090b", light: "#ffffff" },
    });

    // Inject crisp centered Solify logo badge (sized ~21% of QR, well within 30% H-level recovery)
    const vbMatch = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
    const vbSize = vbMatch ? Number(vbMatch[1]) : 45;
    const haloSize = +(vbSize * 0.25).toFixed(3);
    const haloXY = +((vbSize - haloSize) / 2).toFixed(3);
    const haloRadius = +(haloSize * 0.26).toFixed(3);
    const logoSize = +(vbSize * 0.21).toFixed(3);
    const logoXY = +((vbSize - logoSize) / 2).toFixed(3);

    const logoOverlay = `
      <rect x="${haloXY}" y="${haloXY}" width="${haloSize}" height="${haloSize}" rx="${haloRadius}" fill="#ffffff"/>
      <svg x="${logoXY}" y="${logoXY}" width="${logoSize}" height="${logoSize}" viewBox="0 0 64 64" fill="none">
        <rect width="64" height="64" rx="16" fill="#00E599"/>
        <path d="M42.5 21.5C42.5 17.5 38.5 15.5 32 15.5C24.5 15.5 20.5 18.8 20.5 23.8C20.5 28.8 24.8 30.8 32 32C39.2 33.2 43.5 35.2 43.5 40.2C43.5 45.2 39.5 48.5 32 48.5C25.5 48.5 21.5 46.5 21.5 42.5" stroke="#04150E" stroke-width="7.5" stroke-linecap="round"/>
      </svg>
    `;
    svg = svg.replace("</svg>", `${logoOverlay}</svg>`);

    res.setHeader("Content-Type", "image/svg+xml");
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.send(svg);
  } catch {
    return res.status(500).json({ error: "Failed to generate QR code" });
  }
});

// --- Health ---
app.get("/api/v1/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "Solify — Any-Chain, Any-Token to Solana USDC Merchant Checkout",
    settlement: {
      chainId: SOLANA_CHAIN_ID,
      chainName: "Solana Mainnet",
      tokenSymbol: "USDC",
      tokenMint: SOLANA_USDC_MINT,
    },
    coingeckoPlan: config.coingeckoPlan,
    storage: db.storageMode,
    sdk: "@zipzap-protocol/sdk@1.6.1",
  });
});

// --- External Cron / On-Demand Settlement & Expiry Sweep ---
app.all("/api/v1/cron/sweep", async (req: Request, res: Response) => {
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (config.cronSecret) {
    const provided =
      (req.header("x-cron-secret") || "").trim() ||
      extractApiKey(req);
    if (provided !== config.cronSecret) {
      return res.status(401).json({ error: "Invalid or missing cron secret" });
    }
  }
  try {
    const stats = await webhooks.runSweep({ includeAllQr: true });
    await db.flush();
    return res.json({
      ok: true,
      storage: db.storageMode,
      ranAt: new Date().toISOString(),
      ...stats,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Sweep failed" });
  }
});

// --- Chains & Tokens (Powered by ZipZap SDK + CoinGecko API) ---
app.get("/api/v1/chains", async (_req: Request, res: Response) => {
  try {
    const chains = await solify.getSupportedChains();
    res.setHeader("Cache-Control", "public, max-age=120, s-maxage=600, stale-while-revalidate=86400");
    res.json({ totalChains: chains.length, chains });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to load chains" });
  }
});

app.get("/api/v1/tokens/:chainId", async (req: Request, res: Response) => {
  const chainId = Number(req.params.chainId);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    return res.status(400).json({ error: "Invalid chainId" });
  }
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  try {
    const tokens = await solify.getTokensForChain(chainId, search);
    if (!search) {
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=3600");
    }
    return res.json({ chainId, totalTokens: tokens.length, tokens });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to load tokens" });
  }
});

// --- CoinGecko Long-Tail Onchain Data Endpoints ---
app.get("/api/v1/coingecko/trending/:chainId", async (req: Request, res: Response) => {
  const chainId = Number(req.params.chainId);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    return res.status(400).json({ error: "Invalid chainId" });
  }
  try {
    const tokens = await solify.coingecko.getTrendingLongTailTokens(chainId, 12);
    res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
    return res.json({ chainId, poweredBy: "CoinGecko Pro Onchain API", total: tokens.length, tokens });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to fetch CoinGecko trending tokens" });
  }
});

app.get("/api/v1/coingecko/search/:chainId", async (req: Request, res: Response) => {
  const chainId = Number(req.params.chainId);
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!Number.isInteger(chainId) || chainId <= 0 || !q) {
    return res.status(400).json({ error: "Provide valid chainId and q query" });
  }
  try {
    const tokens = await solify.coingecko.searchLongTailTokens(chainId, q, 8);
    return res.json({ chainId, query: q, poweredBy: "CoinGecko Pro Onchain API", total: tokens.length, tokens });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "CoinGecko search failed" });
  }
});

app.get("/api/v1/coingecko/token/:chainId/:address", async (req: Request, res: Response) => {
  const chainId = Number(req.params.chainId);
  const address = String(req.params.address || "").trim();
  if (!Number.isInteger(chainId) || chainId <= 0 || address.length < 20) {
    return res.status(400).json({ error: "Invalid chainId or token contract address" });
  }
  try {
    const token = await solify.coingecko.lookupLongTailToken(chainId, address);
    if (!token) {
      return res.status(404).json({ error: "Token not found on CoinGecko Onchain API for this network" });
    }
    return res.json({ poweredBy: "CoinGecko Onchain API", token });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "CoinGecko lookup failed" });
  }
});

// --- Solana Wallet Authentication (Ed25519 Sign-In, Zero Gas) ---
app.post("/api/v1/auth/nonce", (req: Request, res: Response) => {
  const walletAddress = String(req.body?.walletAddress || "").trim();
  if (!walletAddress || !isValidSolanaWallet(walletAddress)) {
    return res.status(400).json({ error: "Valid Solana wallet address is required." });
  }
  try {
    const challenge = walletAuth.issueChallenge(walletAddress);
    return res.json(challenge);
  } catch (err: any) {
    return res.status(400).json({ error: err?.message || "Failed to create sign-in challenge" });
  }
});

app.post("/api/v1/auth/verify", (req: Request, res: Response) => {
  const walletAddress = String(req.body?.walletAddress || "").trim();
  const signatureBase64 = String(req.body?.signatureBase64 || "").trim();
  const message = typeof req.body?.message === "string" ? req.body.message : undefined;
  if (!walletAddress || !signatureBase64) {
    return res.status(400).json({ error: "walletAddress and signatureBase64 are required." });
  }
  try {
    const session = walletAuth.verifySignature({ walletAddress, signatureBase64, message });
    return res.json({ authenticated: true, ...session });
  } catch (err: any) {
    return res.status(401).json({ error: err?.message || "Signature verification failed" });
  }
});

app.get("/api/v1/auth/me", (req: Request, res: Response) => {
  const wallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!wallet) return res.status(401).json({ authenticated: false });
  return res.json({ authenticated: true, wallet });
});

app.post("/api/v1/auth/logout", (req: Request, res: Response) => {
  walletAuth.revoke(req.header("authorization"));
  return res.json({ ok: true });
});

// --- Merchants (Strictly Gated Behind Solana Wallet Auth) ---
const createMerchantSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(300).optional(),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  solanaSettlementWallet: z.string().min(32).max(64).optional(),
  webhookUrl: z.string().url().optional().or(z.literal("")),
});

app.post("/api/v1/merchants", (req: Request, res: Response) => {
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!ownerWallet) {
    return res.status(401).json({
      error: "Connect and sign in with your Solana wallet first to create a store and generate API keys.",
    });
  }

  const parsed = createMerchantSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid merchant details", details: parsed.error.flatten() });
  }

  const settlementWallet = parsed.data.solanaSettlementWallet?.trim() || ownerWallet;
  if (!isValidSolanaWallet(settlementWallet)) {
    return res.status(400).json({
      error: "Invalid Solana settlement wallet address. Please provide a valid base58 Solana public key.",
    });
  }

  const merchant = db.createMerchant({
    ownerWallet,
    name: parsed.data.name,
    description: parsed.data.description,
    websiteUrl: parsed.data.websiteUrl,
    solanaSettlementWallet: settlementWallet,
    webhookUrl: parsed.data.webhookUrl,
  });

  const baseUrl = getRequestBaseUrl(req);
  return res.status(201).json({
    merchant,
    integration: {
      embedScriptUrl: `${baseUrl}/embed.js`,
      htmlSnippet: `<script src="${baseUrl}/embed.js"></script>\n<button data-solify-key="${merchant.publishableKey}" data-amount="25" data-item="Order #101">Pay with Any Crypto</button>`,
      apiEndpoint: `${baseUrl}/api/v1/checkout/sessions`,
    },
  });
});

app.get("/api/v1/merchants/mine", (req: Request, res: Response) => {
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!ownerWallet) {
    return res.status(401).json({ error: "Solana wallet authentication required." });
  }

  const baseUrl = getRequestBaseUrl(req);
  const stores = db.listMerchantsByOwner(ownerWallet).map((m) => {
    const sessions = db.listSessionsForMerchant(m.id);
    const paymentLinks = db.listPaymentLinksForMerchant(m.id).map((l) => ({
      ...l,
      url: `${baseUrl}/pay/${l.id}`,
    }));
    const paidSessions = sessions.filter((s) => s.status === "settled" || s.status === "submitted");
    const totalSettledUsdc = paidSessions.reduce((sum, s) => sum + s.amountUsd, 0);
    return {
      ...m,
      stats: {
        totalSessions: sessions.length,
        paidOrders: paidSessions.length,
        totalSettledUsdc: Number(totalSettledUsdc.toFixed(2)),
      },
      paymentLinks,
      products: db.listProductsForMerchant(m.id),
      sessions,
      webhookDeliveries: db.listWebhookDeliveries(m.id, 25),
    };
  });

  return res.json({ wallet: ownerWallet, stores });
});

app.post("/api/v1/merchants/:merchantId/rotate-keys", (req: Request, res: Response) => {
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!ownerWallet) {
    return res.status(401).json({ error: "Solana wallet authentication required." });
  }
  const rotated = db.rotateMerchantKeys(String(req.params.merchantId), ownerWallet);
  if (!rotated) {
    return res.status(404).json({ error: "Store not found or not owned by this Solana wallet." });
  }
  return res.json({ merchant: rotated });
});

app.put("/api/v1/merchants/:merchantId/webhook", (req: Request, res: Response) => {
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!ownerWallet) {
    return res.status(401).json({ error: "Solana wallet authentication required." });
  }
  const rawUrl = typeof req.body?.webhookUrl === "string" ? req.body.webhookUrl.trim() : "";
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return res.status(400).json({ error: "Webhook URL must start with https:// or http://" });
      }
    } catch {
      return res.status(400).json({ error: "Invalid webhook URL format." });
    }
  }
  const updated = db.updateMerchantWebhook(String(req.params.merchantId), ownerWallet, rawUrl || undefined);
  if (!updated) {
    return res.status(404).json({ error: "Store not found or not owned by this Solana wallet." });
  }
  return res.json({ merchant: updated });
});

app.post("/api/v1/merchants/:merchantId/webhooks/test", async (req: Request, res: Response) => {
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (!ownerWallet) {
    return res.status(401).json({ error: "Solana wallet authentication required." });
  }
  const merchant = db.findMerchantById(String(req.params.merchantId));
  if (!merchant || (merchant.ownerWallet || merchant.solanaSettlementWallet) !== ownerWallet) {
    return res.status(404).json({ error: "Store not found or not owned by this Solana wallet." });
  }
  try {
    const delivery = await webhooks.sendTestWebhook(merchant);
    return res.json({ delivery });
  } catch (err: any) {
    return res.status(400).json({ error: err?.message || "Failed to send test webhook" });
  }
});

app.get("/api/v1/merchants", (_req: Request, res: Response) => {
  res.json({ merchants: db.listMerchantsPublic() });
});

app.get("/api/v1/merchants/me", (req: Request, res: Response) => {
  const apiKey = extractApiKey(req);
  if (!apiKey) return res.status(401).json({ error: "Missing x-api-key header" });
  const merchant = db.findMerchantByApiKey(apiKey);
  if (!merchant) return res.status(401).json({ error: "Invalid API key" });

  const sessions = db.listSessionsForMerchant(merchant.id);
  const settledUsdc = sessions
    .filter((s) => s.status === "settled" || s.status === "submitted")
    .reduce((sum, s) => sum + s.amountUsd, 0);

  return res.json({
    merchant: {
      id: merchant.id,
      name: merchant.name,
      description: merchant.description,
      solanaSettlementWallet: merchant.solanaSettlementWallet,
      settlementMint: merchant.settlementMint,
      publishableKey: merchant.publishableKey,
      createdAt: merchant.createdAt,
    },
    stats: {
      totalSessions: sessions.length,
      paidOrders: sessions.filter((s) => s.status === "settled" || s.status === "submitted").length,
      totalSettledUsdc: Number(settledUsdc.toFixed(2)),
    },
    sessions,
  });
});

// --- Optional Products & Stock Inventory API ---
function resolveMerchantForWrite(req: Request, explicitMerchantId?: string): MerchantStore | null {
  const apiKey = extractApiKey(req);
  if (apiKey && apiKey.startsWith("sk_solify_")) {
    const merchant = db.findMerchantByApiKey(apiKey);
    if (merchant && (!explicitMerchantId || merchant.id === explicitMerchantId)) {
      return merchant;
    }
  }
  const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
  if (ownerWallet) {
    if (explicitMerchantId) {
      const m = db.findMerchantById(explicitMerchantId);
      if (m && (m.ownerWallet || m.solanaSettlementWallet) === ownerWallet) return m;
      return null;
    }
    const owned = db.listMerchantsByOwner(ownerWallet);
    return owned[0] || null;
  }
  return null;
}

const metadataSchema = z.record(z.string().max(64), z.string().max(256)).optional();

const nullableStockSchema = z.union([z.null(), z.coerce.number().int().min(0).max(10_000_000)]);
const nullableMaxPerOrderSchema = z.union([z.null(), z.coerce.number().int().min(1).max(10_000)]);

const createProductSchema = z.object({
  merchantId: z.string().min(4).optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  sku: z.string().max(64).optional(),
  amountUsd: z.coerce.number().positive().max(1_000_000),
  stock: nullableStockSchema.optional(),
  maxPerOrder: z.coerce.number().int().min(1).max(10_000).optional(),
  active: z.boolean().optional(),
  metadata: metadataSchema,
});

const updateProductSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(300).nullable().optional(),
  sku: z.string().max(64).nullable().optional(),
  amountUsd: z.coerce.number().positive().max(1_000_000).optional(),
  stock: nullableStockSchema.optional(),
  stockDelta: z.coerce.number().int().min(-1_000_000).max(1_000_000).optional(),
  maxPerOrder: nullableMaxPerOrderSchema.optional(),
  active: z.boolean().optional(),
  metadata: z.record(z.string().max(64), z.string().max(256)).nullable().optional(),
});

app.post("/api/v1/products", (req: Request, res: Response) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid product payload", details: parsed.error.flatten() });
  }
  const merchant = resolveMerchantForWrite(req, parsed.data.merchantId);
  if (!merchant) {
    return res.status(401).json({
      error: "Authentication required. Pass your Secret API key (sk_solify_...) via x-api-key or sign in with your Solana wallet.",
    });
  }
  const product = db.createProduct(merchant, parsed.data);
  return res.status(201).json({ product });
});

app.get("/api/v1/products", (req: Request, res: Response) => {
  const apiKey = extractApiKey(req);
  let merchant: MerchantStore | undefined;
  if (apiKey && (apiKey.startsWith("pk_solify_") || apiKey.startsWith("sk_solify_"))) {
    merchant = db.findMerchantByApiKey(apiKey);
  }
  if (!merchant) {
    const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
    const merchantId = typeof req.query.merchantId === "string" ? req.query.merchantId.trim() : "";
    if (ownerWallet) {
      if (merchantId) {
        const m = db.findMerchantById(merchantId);
        if (m && (m.ownerWallet || m.solanaSettlementWallet) === ownerWallet) merchant = m;
      } else {
        merchant = db.listMerchantsByOwner(ownerWallet)[0];
      }
    }
  }
  if (!merchant) {
    return res.status(401).json({ error: "Missing valid x-api-key (pk_solify_ or sk_solify_) or Solana wallet auth." });
  }
  return res.json({
    merchantId: merchant.id,
    products: db.listProductsForMerchant(merchant.id),
  });
});

app.get("/api/v1/products/:productId", (req: Request, res: Response) => {
  const product = db.getProductWithInventory(String(req.params.productId));
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }
  return res.json({ product });
});

  app.patch("/api/v1/products/:productId", async (req: Request, res: Response) => {
    const existing = db.getProductWithInventory(String(req.params.productId));
    if (!existing) {
      return res.status(404).json({ error: "Product not found" });
    }
    const merchant = resolveMerchantForWrite(req, existing.merchantId);
    if (!merchant) {
      return res.status(401).json({
        error: "Authentication required. Pass your Secret API key (sk_solify_...) or sign in with the owning Solana wallet.",
      });
    }
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid product update payload", details: parsed.error.flatten() });
    }
    const updated = db.updateProduct(existing.id, merchant.id, parsed.data);
    if (!updated) return res.status(404).json({ error: "Product not found" });
    if (parsed.data.stock !== undefined || parsed.data.stockDelta !== undefined) {
      await dispatchWebhook(webhooks.emitProductInventoryEvents(merchant, updated));
    }
    return res.json({ product: updated });
  });

  app.delete("/api/v1/products/:productId", (req: Request, res: Response) => {
    const existing = db.getProductWithInventory(String(req.params.productId));
    if (!existing) {
      return res.status(404).json({ error: "Product not found" });
    }
    const merchant = resolveMerchantForWrite(req, existing.merchantId);
    if (!merchant) {
      return res.status(401).json({
        error: "Authentication required. Pass your Secret API key (sk_solify_...) or sign in with the owning Solana wallet.",
      });
    }
    db.deleteProduct(existing.id, merchant.id);
    return res.json({ deleted: true, productId: existing.id });
  });

  // --- Checkout Sessions (Easy 1-Call Integration for Any Store) ---
  const createSessionSchema = z
    .object({
      productId: z.string().min(4).max(80).optional(),
      quantity: z.coerce.number().int().min(1).max(10_000).optional(),
      amountUsd: z.coerce.number().positive().max(1_000_000).optional(),
      itemName: z.string().min(1).max(120).optional(),
      itemDescription: z.string().max(300).optional(),
      orderId: z.string().max(80).optional(),
      successUrl: z.string().url().optional().or(z.literal("")),
      expiresInMinutes: z.coerce.number().int().min(1).max(1440).optional(),
      metadata: metadataSchema,
    })
    .refine((data) => Boolean(data.productId) || (Boolean(data.amountUsd) && Boolean(data.itemName)), {
      message: "Provide either productId or both amountUsd and itemName.",
    });

    app.post("/api/v1/checkout/sessions", async (req: Request, res: Response) => {
      const apiKey = extractApiKey(req);
      if (!apiKey) {
        return res.status(401).json({ error: "Missing x-api-key header (use your Solify pk_solify_ or sk_solify_ key)" });
      }
      const merchant = db.findMerchantByApiKey(apiKey);
      if (!merchant) {
        return res.status(401).json({ error: "Invalid Solify API key" });
      }
      const parsed = createSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid checkout session payload", details: parsed.error.flatten() });
      }

      let session;
      try {
        session = db.createSession(merchant, parsed.data);
      } catch (err: any) {
        if (err instanceof InventoryError) {
          return res.status(err.statusCode).json({
            error: err.message,
            code: err.code,
            availableStock: err.availableStock,
          });
        }
        return res.status(400).json({ error: err?.message || "Failed to create checkout session" });
      }

      await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.created", session));
      const product = session.productId ? db.getProductWithInventory(session.productId) : undefined;
      const baseUrl = getRequestBaseUrl(req);
      return res.status(201).json({
        sessionId: session.id,
        checkoutUrl: `${baseUrl}/checkout/${session.id}`,
        expiresAt: session.expiresAt,
        session,
        ...(product ? { product } : {}),
      });
    });

    app.get("/api/v1/checkout/sessions/:sessionId", async (req: Request, res: Response) => {
      const id = String(req.params.sessionId);
      const shouldCheck = req.query.check === "1" || req.query.check === "true";
      const session = shouldCheck ? await webhooks.checkSingleSession(id) : db.getSession(id);
      if (!session) return res.status(404).json({ error: "Checkout session not found" });
      return res.json({ session });
    });

    // --- Real-Time Session Events Stream (SSE for QR Settlement & 15m Expiry) ---
    app.get("/api/v1/checkout/sessions/:sessionId/events", (req: Request, res: Response) => {
      const session = db.getSession(String(req.params.sessionId));
      if (!session) return res.status(404).json({ error: "Checkout session not found" });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      // Send immediate snapshot
      res.write(`data: ${JSON.stringify({ event: `checkout.session.${session.status}`, session })}\n\n`);

      const unsubscribe = webhooks.subscribeSession(session.id, (payload) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      });

      const keepAlive = setInterval(() => {
        res.write(`: ping\n\n`);
      }, 20_000);

      req.on("close", () => {
        clearInterval(keepAlive);
        unsubscribe();
      });
    });

    const quoteSchema = z.object({
      payChainId: z.coerce.number().int().positive(),
      payToken: z.string().min(1).max(120),
      buyerAddress: z.string().max(120).optional(),
    });

    app.post("/api/v1/checkout/sessions/:sessionId/quote", async (req: Request, res: Response) => {
      const session = db.getSession(String(req.params.sessionId));
      if (!session) return res.status(404).json({ error: "Checkout session not found" });
      if (session.status === "expired") {
        return res.status(410).json({
          error: "This payment link has expired (15-minute session window elapsed). Create a new checkout session to continue.",
          expired: true,
          expiresAt: session.expiresAt,
        });
      }
      if (session.status === "settled" || session.status === "submitted") {
        return res.status(409).json({
          error: "This payment session has already been paid.",
          status: session.status,
        });
      }

      const parsed = quoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid quote parameters", details: parsed.error.flatten() });
      }

      try {
        const quote = await solify.quoteSessionPayment({
          session,
          payChainId: parsed.data.payChainId,
          payToken: parsed.data.payToken,
          buyerAddress: parsed.data.buyerAddress,
        });
        return res.json({ quote });
      } catch (err: any) {
        return res.status(400).json({ error: err?.message || "Unable to find a route to Solana USDC for this token/amount." });
      }
    });

    const confirmSchema = z.object({
      payChainId: z.coerce.number().int().positive(),
      payChainName: z.string().min(1),
      payTokenSymbol: z.string().min(1),
      payTokenAddress: z.string().min(1),
      payAmountFormatted: z.string().min(1),
      routeLabel: z.string().min(1),
      routeType: z.string().min(1),
      txHash: z.string().min(10),
      buyerAddress: z.string().min(10),
    });

    app.post("/api/v1/checkout/sessions/:sessionId/confirm", async (req: Request, res: Response) => {
      const session = db.getSession(String(req.params.sessionId));
      if (!session) return res.status(404).json({ error: "Checkout session not found" });
      if (session.status === "expired") {
        return res.status(410).json({
          error: "This payment link has expired and can no longer accept payments.",
          expired: true,
        });
      }

      const parsed = confirmSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid payment confirmation payload" });
      }

      let explorerUrl: string | undefined;
      let status: "submitted" | "settled" = "submitted";
      try {
        const txSt: any = await solify.zipzap.getTxStatus({
          chainId: parsed.data.payChainId,
          txHash: parsed.data.txHash,
        });
        explorerUrl = txSt?.explorerUrl;
        if (txSt?.found && (txSt.status === "success" || txSt.status === "confirmed" || txSt.status === "finalized")) {
          status = "settled";
        }
      } catch {
        // Non-core EVM chains may not have a static RPC in ZipZapClient; keep submitted
      }

      const updated = db.updateSessionPayment(session.id, status, {
        ...parsed.data,
        submittedAt: new Date().toISOString(),
        settledAt: status === "settled" ? new Date().toISOString() : undefined,
        explorerUrl,
      });

      // Fire signed merchant webhook & push live SSE update
      if (updated) {
        await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.submitted", updated));
        if (status === "settled") {
          await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.settled", updated));
        }
      }

      return res.json({ session: updated });
    });

    // Cancel an unpaid open checkout session immediately (releases any reserved product stock)
      app.post("/api/v1/checkout/sessions/:sessionId/cancel", async (req: Request, res: Response) => {
        const session = db.getSession(String(req.params.sessionId));
        if (!session) return res.status(404).json({ error: "Checkout session not found" });
        if (session.status === "settled" || session.status === "submitted") {
          return res.status(409).json({
            error: "Cannot cancel a session that has already been paid or submitted.",
            status: session.status,
          });
        }
        const expired = session.status === "expired" ? session : db.markSessionExpired(session.id) || session;
        await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.expired", expired));
        const product = expired.productId ? db.getProductWithInventory(expired.productId) : undefined;
        return res.json({
          session: expired,
          ...(product ? { product } : {}),
        });
      });

      // --- Reusable 1-Link Payment Links (Stripe Payment Links style: /pay/lnk_...) ---
      const createPaymentLinkSchema = z.object({
        merchantId: z.string().min(4),
        title: z.string().min(1).max(120),
        description: z.string().max(300).optional(),
        amountUsd: z.coerce.number().positive().max(1_000_000),
      });

      app.post("/api/v1/payment-links", (req: Request, res: Response) => {
        const ownerWallet = walletAuth.verifyBearer(req.header("authorization"));
        if (!ownerWallet) {
          return res.status(401).json({ error: "Connect and sign in with your Solana wallet to create a Payment Link." });
        }
        const parsed = createPaymentLinkSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: "Invalid payment link details", details: parsed.error.flatten() });
        }
        const merchant = db.findMerchantById(parsed.data.merchantId);
        if (!merchant || (merchant.ownerWallet || merchant.solanaSettlementWallet) !== ownerWallet) {
          return res.status(404).json({ error: "Store not found or not owned by your connected Solana wallet." });
        }
        const link = db.createPaymentLink(merchant, parsed.data);
        const baseUrl = getRequestBaseUrl(req);
        return res.status(201).json({
          paymentLink: {
            ...link,
            url: `${baseUrl}/pay/${link.id}`,
          },
        });
      });

        app.get("/api/v1/payment-links/:linkId", async (req: Request, res: Response) => {
          const link = db.getPaymentLink(String(req.params.linkId));
          if (!link) return res.status(404).json({ error: "Payment link not found or inactive." });
          const merchant = db.findMerchantById(link.merchantId);
          if (!merchant) return res.status(404).json({ error: "Merchant store not found." });

          // Auto-create a fresh Checkout Session for this visitor so the 1-Link works for unlimited buyers
          const session = db.createSession(merchant, {
            amountUsd: link.amountUsd,
            itemName: link.title,
            itemDescription: link.description,
            orderId: `LNK-${link.id.slice(-6).toUpperCase()}`,
          });
          await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.created", session));
          const baseUrl = getRequestBaseUrl(req);
          return res.json({
            paymentLink: { ...link, url: `${baseUrl}/pay/${link.id}` },
            sessionUrl: `${baseUrl}/pay/${link.id}/${session.id}`,
            session,
          });
        });

        // --- Built-in Real Merchant Storefront Demo (/demo) + Live HMAC Webhook Receiver ---
        function verifyDemoWebhookSignature(rawBody: string, sigHeader: string): boolean {
          if (!sigHeader) return false;
          const parts = Object.fromEntries(
            sigHeader.split(",").map((p) => {
              const idx = p.indexOf("=");
              return idx > 0 ? [p.slice(0, idx).trim(), p.slice(idx + 1).trim()] : [p.trim(), ""];
            })
          );
          if (!parts.t || !parts.v1) return false;
          // Verify against any registered merchant secret key (supports both demo store and custom stores)
          const keys = [
            process.env.SOLIFY_SECRET_KEY || "sk_solify_demo_hackathon_2026",
            ...db.listMerchantsPublic().map((m) => db.findMerchantById(m.id)?.secretKey).filter((k): k is string => Boolean(k)),
          ];
          const provided = Buffer.from(parts.v1);
          for (const secretKey of new Set(keys)) {
            const expected = Buffer.from(
              crypto.createHmac("sha256", secretKey).update(`${parts.t}.${rawBody}`).digest("hex")
            );
            if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) {
              return true;
            }
          }
          return false;
        }

        app.post("/demo/webhooks/solify", (req: Request, res: Response) => {
          const rawBody = typeof (req as any).rawBody === "string" ? (req as any).rawBody : JSON.stringify(req.body || {});
          const sigHeader = String(req.header("x-solify-signature") || "");
          const eventHeader = String(req.header("x-solify-event") || "unknown");
          const verified = verifyDemoWebhookSignature(rawBody, sigHeader);
          const parsed = req.body && typeof req.body === "object" ? req.body : {};

          const entry = {
            id: parsed?.id || `wh_${Date.now()}`,
            event: parsed?.event || eventHeader,
            verified,
            sessionId: parsed?.data?.session?.id || null,
            status: parsed?.data?.session?.status || null,
            amountUsd: parsed?.data?.session?.amountUsd ?? null,
            receivedAt: new Date().toISOString(),
          };
          db.recordDemoWebhook(entry);
          return res.json({ received: true, verified });
        });

        app.get("/demo/api/webhooks-log", (_req: Request, res: Response) => {
          return res.json({ webhooks: db.listDemoWebhooks() });
        });

        app.get(["/demo", "/demo/"], (_req: Request, res: Response) => {
          return res.sendFile(path.join(demoDir, "index.html"));
        });

        // --- Static Frontend & Drop-in Embed ---
        app.use(express.static(publicDir));

        // Visiting a reusable 1-Link (/pay/lnk_...) mints a unique 15-minute session slug
        // and redirects the buyer to /pay/:linkId/:sessionId (Stripe Payment Links behavior)
          app.get("/pay/:linkId", async (req: Request, res: Response) => {
            const link = db.getPaymentLink(String(req.params.linkId));
            if (!link) return res.sendFile(path.join(publicDir, "index.html"));
            const merchant = db.findMerchantById(link.merchantId);
            if (!merchant) return res.sendFile(path.join(publicDir, "index.html"));

            const session = db.createSession(merchant, {
              amountUsd: link.amountUsd,
              itemName: link.title,
              itemDescription: link.description,
              orderId: `LNK-${link.id.slice(-6).toUpperCase()}`,
            });
            await dispatchWebhook(webhooks.emitSessionEvent("checkout.session.created", session));
            const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
            return res.redirect(302, `/pay/${encodeURIComponent(link.id)}/${encodeURIComponent(session.id)}${qs}`);
          });

          app.get("/pay/:linkId/:sessionId", (_req: Request, res: Response) => {
            res.sendFile(path.join(publicDir, "index.html"));
          });

          app.get("/checkout/:sessionId", (_req: Request, res: Response) => {
            res.sendFile(path.join(publicDir, "index.html"));
          });

          app.get(["/merchant", "/merchant/:section", "/docs", "/docs/:section"], (_req: Request, res: Response) => {
            res.sendFile(path.join(publicDir, "index.html"));
          });

          app.get("*", (_req: Request, res: Response) => {
            res.sendFile(path.join(publicDir, "index.html"));
          });

          if (!config.isVercel) {
            db.syncFromNeon()
              .then(() => {
                webhooks.startWatcher(12_000);
                app.listen(config.port, () => {
                  console.log(
                    `⚡ Solify running at ${config.publicBaseUrl} (Storage: ${db.storageMode} · Settlement: Solana USDC · Data: CoinGecko API)`
                  );
                });
              })
              .catch((err) => {
                console.error("Failed to initialize Solify storage:", err);
                process.exit(1);
              });
          }

          export default app;
