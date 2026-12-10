import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { Keypair } from "@solana/web3.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { config, SOLANA_USDC_MINT } from "../config.js";

export interface MerchantStore {
  id: string;
  ownerWallet: string;
  name: string;
  description: string;
  websiteUrl?: string;
  solanaSettlementWallet: string;
  settlementMint: string;
  publishableKey: string;
  secretKey: string;
  webhookUrl?: string;
  createdAt: string;
}

export interface CheckoutSession {
  id: string;
  merchantId: string;
  merchantName: string;
  solanaSettlementWallet: string;
  productId?: string;
  quantity?: number;
  unitAmountUsd?: number;
  itemName: string;
  itemDescription?: string;
  orderId?: string;
  amountUsd: number;
  amountUsdcAtomic: string;
  successUrl?: string;
  metadata?: Record<string, string>;
  solanaReference?: string;
  webhookEventsSent?: string[];
  status: "open" | "submitted" | "settled" | "expired";
  payment?: {
    payChainId: number;
    payChainName: string;
    payTokenSymbol: string;
    payTokenAddress: string;
    payAmountFormatted: string;
    routeLabel: string;
    routeType: string;
    txHash: string;
    buyerAddress: string;
    submittedAt: string;
    settledAt?: string;
    explorerUrl?: string;
    settlementTxHash?: string;
  };
  createdAt: string;
  expiresAt: string;
}

export interface Product {
  id: string;
  merchantId: string;
  name: string;
  description?: string;
  sku?: string;
  amountUsd: number;
  /** null = unlimited stock (default / optional) */
  stock: number | null;
  soldCount: number;
  maxPerOrder?: number;
  active: boolean;
  metadata?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductWithInventory extends Product {
  reservedCount: number;
  availableStock: number | null;
  inStock: boolean;
}

export class InventoryError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly availableStock: number | null;

  constructor(message: string, code: string, statusCode = 409, availableStock: number | null = 0) {
    super(message);
    this.name = "InventoryError";
    this.code = code;
    this.statusCode = statusCode;
    this.availableStock = availableStock;
  }
}

export interface PaymentLink {
  id: string;
  merchantId: string;
  ownerWallet: string;
  merchantName: string;
  solanaSettlementWallet: string;
  title: string;
  description?: string;
  amountUsd: number;
  active: boolean;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  merchantId: string;
  sessionId?: string;
  event: string;
  url: string;
  ok: boolean;
  statusCode?: number;
  attempts: number;
  durationMs: number;
  error?: string;
  createdAt: string;
}

export interface DemoWebhookLog {
  id: string;
  event: string;
  verified: boolean;
  sessionId: string | null;
  status: string | null;
  amountUsd: number | null;
  receivedAt: string;
}

interface DatabaseSchema {
  merchants: MerchantStore[];
  sessions: CheckoutSession[];
  products?: Product[];
  paymentLinks?: PaymentLink[];
  webhookDeliveries?: WebhookDelivery[];
  demoWebhooks?: DemoWebhookLog[];
}

export const DEFAULT_SESSION_TTL_MINUTES = 15;

export class SolifyStoreDB {
  private data: DatabaseSchema = {
    merchants: [],
    sessions: [],
    products: [],
    paymentLinks: [],
    webhookDeliveries: [],
    demoWebhooks: [],
  };
  private readonly sql: NeonQueryFunction<false, false> | null = config.databaseUrl
    ? neon(config.databaseUrl)
    : null;
  public readonly storageMode: "neon" | "file" = this.sql ? "neon" : "file";
  private neonTableReady = false;
  private neonLoadedOnce = false;
  private pendingSave: Promise<void> = Promise.resolve();
  private dirtyForNeon = false;

  constructor() {
    if (!this.sql) {
      this.load();
      this.ensureDemoMerchant();
    }
  }

  public async syncFromNeon(force = false): Promise<void> {
    if (!this.sql) return;
    if (this.neonLoadedOnce && !force) return;

    if (!this.neonTableReady) {
      await this.sql`
        CREATE TABLE IF NOT EXISTS solify_state (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      this.neonTableReady = true;
    }

    const rows = await this.sql`SELECT payload FROM solify_state WHERE id = 'main' LIMIT 1`;
    const row = rows[0] as { payload?: DatabaseSchema } | undefined;
    if (row?.payload && Array.isArray(row.payload.merchants) && Array.isArray(row.payload.sessions)) {
      this.data = {
        merchants: row.payload.merchants,
        sessions: row.payload.sessions,
        products: Array.isArray(row.payload.products) ? row.payload.products : [],
        paymentLinks: Array.isArray(row.payload.paymentLinks) ? row.payload.paymentLinks : [],
        webhookDeliveries: Array.isArray(row.payload.webhookDeliveries) ? row.payload.webhookDeliveries : [],
        demoWebhooks: Array.isArray(row.payload.demoWebhooks) ? row.payload.demoWebhooks : [],
      };
      this.neonLoadedOnce = true;
      // Ensure demo product/link exist if migrating from older state
      const needsSeed =
        this.data.merchants.length === 0 ||
        !this.data.paymentLinks?.length ||
        !this.data.products?.length;
      if (needsSeed) {
        this.ensureDemoMerchant();
        await this.flush();
      }
      return;
    }

    // First-time Neon bootstrap: import local seed or create default demo store
    this.load();
    this.ensureDemoMerchant();
    this.neonLoadedOnce = true;
    await this.flush();
  }

  public async flush(): Promise<void> {
    if (!this.sql) return;
    if (this.dirtyForNeon) {
      this.dirtyForNeon = false;
      const snapshot = JSON.stringify(this.data);
      this.pendingSave = this.pendingSave
        .catch(() => {})
        .then(async () => {
          if (!this.neonTableReady) {
            await this.sql!`
              CREATE TABLE IF NOT EXISTS solify_state (
                id TEXT PRIMARY KEY,
                payload JSONB NOT NULL,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
              )
            `;
            this.neonTableReady = true;
          }
          await this.sql!`
            INSERT INTO solify_state (id, payload, updated_at)
            VALUES ('main', ${snapshot}::jsonb, NOW())
            ON CONFLICT (id)
            DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
          `;
        });
    }
    await this.pendingSave;
  }

  public recordDemoWebhook(entry: DemoWebhookLog): void {
    if (!this.data.demoWebhooks) this.data.demoWebhooks = [];
    this.data.demoWebhooks.unshift(entry);
    if (this.data.demoWebhooks.length > 30) {
      this.data.demoWebhooks = this.data.demoWebhooks.slice(0, 30);
    }
    this.save();
  }

  public listDemoWebhooks(): DemoWebhookLog[] {
    return this.data.demoWebhooks || [];
  }

  private load() {
    try {
      if (fs.existsSync(config.dataFilePath)) {
        const raw = fs.readFileSync(config.dataFilePath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.merchants) && Array.isArray(parsed.sessions)) {
          this.data = {
            merchants: parsed.merchants,
            sessions: parsed.sessions,
            products: Array.isArray(parsed.products) ? parsed.products : [],
            paymentLinks: Array.isArray(parsed.paymentLinks) ? parsed.paymentLinks : [],
            webhookDeliveries: Array.isArray(parsed.webhookDeliveries) ? parsed.webhookDeliveries : [],
          };
        }
      }
    } catch {
      this.data = { merchants: [], sessions: [], products: [], paymentLinks: [], webhookDeliveries: [] };
    }
  }

  private save() {
    if (this.sql) {
      this.dirtyForNeon = true;
      // Fire background upsert when running as persistent server; Vercel middleware awaits flush()
      if (!config.isVercel) {
        this.flush().catch((err) => {
          console.error("[SolifyStoreDB] Neon save error:", err?.message || err);
        });
      }
      return;
    }
    const dir = path.dirname(config.dataFilePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(config.dataFilePath, JSON.stringify(this.data, null, 2), "utf8");
  }

  private ensureDemoMerchant() {
    if (this.data.merchants.length === 0) {
      const now = new Date().toISOString();
      this.data.merchants.push({
        id: "store_solify_demo",
        ownerWallet: "CUzz68q7BraxfLQuk2LXkJF3hL8SXLsB1F6t2rVXnKQt",
        name: "Solify Demo Store",
        description: "Official CoinGecko Long Tail Hackathon demo storefront settling every payment into Solana USDC.",
        websiteUrl: "https://solify.example",
        solanaSettlementWallet: "CUzz68q7BraxfLQuk2LXkJF3hL8SXLsB1F6t2rVXnKQt",
        settlementMint: SOLANA_USDC_MINT,
        publishableKey: "pk_solify_demo_hackathon_2026",
        secretKey: "sk_solify_demo_hackathon_2026",
        createdAt: now,
      });
    }
    if (!this.data.paymentLinks) this.data.paymentLinks = [];
    if (this.data.paymentLinks.length === 0) {
      this.data.paymentLinks.push({
        id: "lnk_solify_demo",
        merchantId: "store_solify_demo",
        ownerWallet: "CUzz68q7BraxfLQuk2LXkJF3hL8SXLsB1F6t2rVXnKQt",
        merchantName: "Solify Demo Store",
        solanaSettlementWallet: "CUzz68q7BraxfLQuk2LXkJF3hL8SXLsB1F6t2rVXnKQt",
        title: "Pro Developer License",
        description: "Instant lifetime access. Pay with any token on 50+ chains — settles in Solana USDC.",
        amountUsd: 25,
        active: true,
        createdAt: new Date().toISOString(),
      });
    }
    if (!this.data.products) this.data.products = [];
    if (this.data.products.length === 0) {
      const now = new Date().toISOString();
      this.data.products.push({
        id: "prod_solify_demo_hwkey",
        merchantId: "store_solify_demo",
        name: "Developer Hardware Key & Pro Bundle",
        description: "Limited batch hardware security key + lifetime Pro license. Settled in Solana USDC.",
        sku: "SOLIFY-HW-001",
        amountUsd: 45,
        stock: 25,
        soldCount: 0,
        maxPerOrder: 5,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    this.save();
  }

  public createMerchant(input: {
    ownerWallet: string;
    name: string;
    description?: string;
    websiteUrl?: string;
    solanaSettlementWallet: string;
    webhookUrl?: string;
  }): MerchantStore {
    const merchant: MerchantStore = {
      id: `store_${crypto.randomBytes(6).toString("hex")}`,
      ownerWallet: input.ownerWallet.trim(),
      name: input.name.trim(),
      description: (input.description || "").trim(),
      websiteUrl: input.websiteUrl?.trim() || undefined,
      solanaSettlementWallet: input.solanaSettlementWallet.trim(),
      settlementMint: SOLANA_USDC_MINT,
      publishableKey: `pk_solify_${crypto.randomBytes(12).toString("hex")}`,
      secretKey: `sk_solify_${crypto.randomBytes(18).toString("hex")}`,
      webhookUrl: input.webhookUrl?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    this.data.merchants.unshift(merchant);
    this.save();
    return merchant;
  }

  public listMerchantsByOwner(ownerWallet: string): MerchantStore[] {
    const clean = ownerWallet.trim();
    return this.data.merchants.filter(
      (m) => (m.ownerWallet || m.solanaSettlementWallet) === clean
    );
  }

  public rotateMerchantKeys(merchantId: string, ownerWallet: string): MerchantStore | null {
    const m = this.data.merchants.find((item) => item.id === merchantId);
    if (!m) return null;
    if ((m.ownerWallet || m.solanaSettlementWallet) !== ownerWallet.trim()) return null;
    m.publishableKey = `pk_solify_${crypto.randomBytes(12).toString("hex")}`;
    m.secretKey = `sk_solify_${crypto.randomBytes(18).toString("hex")}`;
    this.save();
    return m;
  }

  public updateMerchantWebhook(merchantId: string, ownerWallet: string, webhookUrl?: string): MerchantStore | null {
    const m = this.data.merchants.find((item) => item.id === merchantId);
    if (!m) return null;
    if ((m.ownerWallet || m.solanaSettlementWallet) !== ownerWallet.trim()) return null;
    m.webhookUrl = webhookUrl?.trim() || undefined;
    this.save();
    return m;
  }

  public listMerchantsPublic(): Array<Omit<MerchantStore, "secretKey">> {
    return this.data.merchants.map(({ secretKey: _sk, ...pub }) => pub);
  }

  public findMerchantByApiKey(apiKey: string): MerchantStore | undefined {
    const clean = apiKey.trim();
    return this.data.merchants.find((m) => m.secretKey === clean || m.publishableKey === clean);
  }

  public findMerchantById(id: string): MerchantStore | undefined {
    return this.data.merchants.find((m) => m.id === id);
  }

  public createSession(
    merchant: MerchantStore,
    input: {
      amountUsd?: number;
      itemName?: string;
      itemDescription?: string;
      productId?: string;
      quantity?: number;
      orderId?: string;
      successUrl?: string;
      expiresInMinutes?: number;
      metadata?: Record<string, string>;
    }
  ): CheckoutSession {
    const now = Date.now();
    const ttlMinutes = Math.min(1440, Math.max(1, input.expiresInMinutes ?? DEFAULT_SESSION_TTL_MINUTES));

    let resolvedAmountUsd = input.amountUsd;
    let resolvedItemName = input.itemName?.trim();
    let resolvedItemDescription = input.itemDescription?.trim() || undefined;
    let resolvedProductId: string | undefined;
    let resolvedQuantity: number | undefined;
    let resolvedUnitAmountUsd: number | undefined;

    if (input.productId) {
      const product = this.getProductWithInventory(input.productId.trim());
      if (!product || product.merchantId !== merchant.id) {
        throw new InventoryError("Product not found for this merchant.", "PRODUCT_NOT_FOUND", 404, null);
      }
      if (!product.active) {
        throw new InventoryError("This product is currently inactive.", "PRODUCT_INACTIVE", 409, product.availableStock);
      }
      const qty = Math.max(1, Math.floor(input.quantity ?? 1));
      if (product.maxPerOrder && qty > product.maxPerOrder) {
        throw new InventoryError(
          `Maximum ${product.maxPerOrder} units allowed per order for "${product.name}".`,
          "MAX_PER_ORDER_EXCEEDED",
          400,
          product.availableStock
        );
      }
      if (product.stock !== null && (product.availableStock ?? 0) < qty) {
        const avail = product.availableStock ?? 0;
        throw new InventoryError(
          avail <= 0
            ? `"${product.name}" is currently out of stock.`
            : `Only ${avail} unit${avail === 1 ? "" : "s"} left in stock for "${product.name}".`,
          "OUT_OF_STOCK",
          409,
          avail
        );
      }
      resolvedProductId = product.id;
      resolvedQuantity = qty;
      resolvedUnitAmountUsd = product.amountUsd;
      resolvedAmountUsd = Number((product.amountUsd * qty).toFixed(2));
      resolvedItemName = resolvedItemName || (qty > 1 ? `${product.name} × ${qty}` : product.name);
      resolvedItemDescription = resolvedItemDescription || product.description;
    }

    if (!resolvedAmountUsd || resolvedAmountUsd <= 0 || !resolvedItemName) {
      throw new InventoryError(
        "Provide either productId or both amountUsd and itemName.",
        "INVALID_SESSION_INPUT",
        400,
        null
      );
    }

    const atomic = BigInt(Math.round(resolvedAmountUsd * 1_000_000)).toString();
    const session: CheckoutSession = {
      id: `cs_${crypto.randomBytes(8).toString("hex")}`,
      merchantId: merchant.id,
      merchantName: merchant.name,
      solanaSettlementWallet: merchant.solanaSettlementWallet,
      productId: resolvedProductId,
      quantity: resolvedQuantity,
      unitAmountUsd: resolvedUnitAmountUsd,
      itemName: resolvedItemName,
      itemDescription: resolvedItemDescription,
      orderId: input.orderId?.trim() || undefined,
      amountUsd: Number(resolvedAmountUsd.toFixed(2)),
      amountUsdcAtomic: atomic,
      successUrl: input.successUrl?.trim() || undefined,
      metadata: input.metadata && Object.keys(input.metadata).length > 0 ? input.metadata : undefined,
      solanaReference: Keypair.generate().publicKey.toBase58(),
      webhookEventsSent: [],
      status: "open",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlMinutes * 60 * 1000).toISOString(),
    };
    this.data.sessions.unshift(session);
    this.save();
    return session;
  }

  private syncExpiration(s: CheckoutSession): boolean {
    if (s.status === "open" && s.expiresAt) {
      const exp = new Date(s.expiresAt).getTime();
      if (Number.isFinite(exp) && Date.now() >= exp) {
        s.status = "expired";
        return true;
      }
    }
    return false;
  }

  public getSession(id: string): CheckoutSession | undefined {
    const s = this.data.sessions.find((item) => item.id === id);
    if (s && this.syncExpiration(s)) {
      this.save();
    }
    return s;
  }

  public listSessionsForMerchant(merchantId: string): CheckoutSession[] {
    let dirty = false;
    const list = this.data.sessions.filter((s) => s.merchantId === merchantId).slice(0, 50);
    for (const s of list) {
      if (this.syncExpiration(s)) dirty = true;
    }
    if (dirty) this.save();
    return list;
  }

  private commitProductSaleForSession(s: CheckoutSession): void {
    if (!s.productId) return;
    const product = (this.data.products || []).find((p) => p.id === s.productId);
    if (!product) return;
    const qty = Math.max(1, Math.floor(s.quantity ?? 1));
    product.soldCount = (product.soldCount || 0) + qty;
    product.updatedAt = new Date().toISOString();
  }

  public updateSessionPayment(
    sessionId: string,
    status: CheckoutSession["status"],
    payment: CheckoutSession["payment"]
  ): CheckoutSession | undefined {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    if (!s) return undefined;
    const prevStatus = s.status;
    s.status = status;
    s.payment = payment;
    if (status === "settled" && prevStatus !== "settled") {
      this.commitProductSaleForSession(s);
    }
    this.save();
    return s;
  }

  public listActiveSessions(): CheckoutSession[] {
    return this.data.sessions.filter((s) => s.status === "open" || s.status === "submitted");
  }

  public isSettlementTxClaimed(txHash: string): boolean {
    const clean = txHash.trim();
    return this.data.sessions.some(
      (s) => s.payment?.settlementTxHash === clean || s.payment?.txHash === clean
    );
  }

  public markSessionExpired(sessionId: string): CheckoutSession | undefined {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    if (!s || s.status !== "open") return undefined;
    s.status = "expired";
    this.save();
    return s;
  }

  public markSessionSettled(
    sessionId: string,
    paymentPatch?: Partial<NonNullable<CheckoutSession["payment"]>>
  ): CheckoutSession | undefined {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    if (!s || s.status === "settled") return undefined;
    const nowIso = new Date().toISOString();
    s.status = "settled";
    if (s.payment) {
      s.payment = { ...s.payment, ...paymentPatch, settledAt: paymentPatch?.settledAt || nowIso };
    } else if (paymentPatch && paymentPatch.txHash) {
      s.payment = {
        payChainId: paymentPatch.payChainId ?? 101,
        payChainName: paymentPatch.payChainName ?? "Solana Mainnet",
        payTokenSymbol: paymentPatch.payTokenSymbol ?? "USDC",
        payTokenAddress: paymentPatch.payTokenAddress ?? SOLANA_USDC_MINT,
        payAmountFormatted: paymentPatch.payAmountFormatted ?? s.amountUsd.toFixed(2),
        routeLabel: paymentPatch.routeLabel ?? "Solana Pay QR (Direct SPL USDC)",
        routeType: paymentPatch.routeType ?? "solana_direct_usdc",
        txHash: paymentPatch.txHash,
        buyerAddress: paymentPatch.buyerAddress ?? "solana-qr-payer",
        submittedAt: paymentPatch.submittedAt ?? nowIso,
        settledAt: paymentPatch.settledAt ?? nowIso,
        explorerUrl: paymentPatch.explorerUrl ?? `https://solscan.io/tx/${paymentPatch.txHash}`,
      };
    }
    this.commitProductSaleForSession(s);
    this.save();
    return s;
  }

  public hasWebhookEventBeenSent(sessionId: string, event: string): boolean {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    return Boolean(s?.webhookEventsSent?.includes(event));
  }

  public markWebhookEventSent(sessionId: string, event: string): void {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    if (!s) return;
    if (!s.webhookEventsSent) s.webhookEventsSent = [];
    if (!s.webhookEventsSent.includes(event)) {
      s.webhookEventsSent.push(event);
      this.save();
    }
  }

  public recordWebhookDelivery(input: Omit<WebhookDelivery, "id" | "createdAt">): WebhookDelivery {
    if (!this.data.webhookDeliveries) this.data.webhookDeliveries = [];
    const delivery: WebhookDelivery = {
      id: `whd_${crypto.randomBytes(6).toString("hex")}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.data.webhookDeliveries.unshift(delivery);
    if (this.data.webhookDeliveries.length > 300) {
      this.data.webhookDeliveries = this.data.webhookDeliveries.slice(0, 300);
    }
    this.save();
    return delivery;
  }

  public listWebhookDeliveries(merchantId: string, limit = 30): WebhookDelivery[] {
    return (this.data.webhookDeliveries || [])
      .filter((d) => d.merchantId === merchantId)
      .slice(0, limit);
  }

  public createPaymentLink(
    merchant: MerchantStore,
    input: { title: string; description?: string; amountUsd: number }
  ): PaymentLink {
    if (!this.data.paymentLinks) this.data.paymentLinks = [];
    const link: PaymentLink = {
      id: `lnk_${crypto.randomBytes(5).toString("hex")}`,
      merchantId: merchant.id,
      ownerWallet: merchant.ownerWallet || merchant.solanaSettlementWallet,
      merchantName: merchant.name,
      solanaSettlementWallet: merchant.solanaSettlementWallet,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      amountUsd: Number(input.amountUsd.toFixed(2)),
      active: true,
      createdAt: new Date().toISOString(),
    };
    this.data.paymentLinks.unshift(link);
    this.save();
    return link;
  }

  public getPaymentLink(id: string): PaymentLink | undefined {
    return (this.data.paymentLinks || []).find((l) => l.id === id && l.active);
  }

  public listPaymentLinksForMerchant(merchantId: string): PaymentLink[] {
    return (this.data.paymentLinks || []).filter((l) => l.merchantId === merchantId);
  }

  // --- Optional Products & Stock Inventory ---
  private computeProductInventory(product: Product): ProductWithInventory {
    let dirty = false;
    let reservedCount = 0;
    for (const s of this.data.sessions) {
      if (s.productId !== product.id) continue;
      if (this.syncExpiration(s)) dirty = true;
      if (s.status === "open" || s.status === "submitted") {
        reservedCount += Math.max(1, Math.floor(s.quantity ?? 1));
      }
    }
    if (dirty) this.save();

    const availableStock =
      product.stock === null
        ? null
        : Math.max(0, product.stock - (product.soldCount || 0) - reservedCount);

    return {
      ...product,
      reservedCount,
      availableStock,
      inStock: product.active && (availableStock === null || availableStock > 0),
    };
  }

  public createProduct(
    merchant: MerchantStore,
    input: {
      name: string;
      description?: string;
      sku?: string;
      amountUsd: number;
      stock?: number | null;
      maxPerOrder?: number;
      active?: boolean;
      metadata?: Record<string, string>;
    }
  ): ProductWithInventory {
    if (!this.data.products) this.data.products = [];
    const now = new Date().toISOString();
    const normalizedStock =
      input.stock === undefined || input.stock === null
        ? null
        : Math.max(0, Math.floor(input.stock));
    const product: Product = {
      id: `prod_${crypto.randomBytes(6).toString("hex")}`,
      merchantId: merchant.id,
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      sku: input.sku?.trim() || undefined,
      amountUsd: Number(input.amountUsd.toFixed(2)),
      stock: normalizedStock,
      soldCount: 0,
      maxPerOrder: input.maxPerOrder ? Math.max(1, Math.floor(input.maxPerOrder)) : undefined,
      active: input.active ?? true,
      metadata: input.metadata && Object.keys(input.metadata).length > 0 ? input.metadata : undefined,
      createdAt: now,
      updatedAt: now,
    };
    this.data.products.unshift(product);
    this.save();
    return this.computeProductInventory(product);
  }

  public getProductWithInventory(productId: string): ProductWithInventory | undefined {
    const product = (this.data.products || []).find((p) => p.id === productId);
    if (!product) return undefined;
    return this.computeProductInventory(product);
  }

  public listProductsForMerchant(merchantId: string): ProductWithInventory[] {
    return (this.data.products || [])
      .filter((p) => p.merchantId === merchantId)
      .map((p) => this.computeProductInventory(p));
  }

  public updateProduct(
    productId: string,
    merchantId: string,
    patch: {
      name?: string;
      description?: string | null;
      sku?: string | null;
      amountUsd?: number;
      stock?: number | null;
      stockDelta?: number;
      maxPerOrder?: number | null;
      active?: boolean;
      metadata?: Record<string, string> | null;
    }
  ): ProductWithInventory | undefined {
    const product = (this.data.products || []).find(
      (p) => p.id === productId && p.merchantId === merchantId
    );
    if (!product) return undefined;

    if (patch.name !== undefined) product.name = patch.name.trim();
    if (patch.description !== undefined) {
      product.description = patch.description ? patch.description.trim() : undefined;
    }
    if (patch.sku !== undefined) {
      product.sku = patch.sku ? patch.sku.trim() : undefined;
    }
    if (patch.amountUsd !== undefined) {
      product.amountUsd = Number(patch.amountUsd.toFixed(2));
    }
    if (patch.stock !== undefined) {
      product.stock = patch.stock === null ? null : Math.max(0, Math.floor(patch.stock));
    } else if (patch.stockDelta !== undefined && Number.isFinite(patch.stockDelta)) {
      const base = product.stock === null ? product.soldCount : product.stock;
      product.stock = Math.max(product.soldCount, Math.floor(base + patch.stockDelta));
    }
    if (patch.maxPerOrder !== undefined) {
      product.maxPerOrder =
        patch.maxPerOrder === null ? undefined : Math.max(1, Math.floor(patch.maxPerOrder));
    }
    if (patch.active !== undefined) product.active = patch.active;
    if (patch.metadata !== undefined) {
      product.metadata =
        patch.metadata && Object.keys(patch.metadata).length > 0 ? patch.metadata : undefined;
    }
    product.updatedAt = new Date().toISOString();
    this.save();
    return this.computeProductInventory(product);
  }

  public deleteProduct(productId: string, merchantId: string): boolean {
    if (!this.data.products) return false;
    const idx = this.data.products.findIndex(
      (p) => p.id === productId && p.merchantId === merchantId
    );
    if (idx === -1) return false;
    this.data.products.splice(idx, 1);
    this.save();
    return true;
  }
}
