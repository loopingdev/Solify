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
  itemName: string;
  itemDescription?: string;
  orderId?: string;
  amountUsd: number;
  amountUsdcAtomic: string;
  successUrl?: string;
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
  };
  createdAt: string;
  expiresAt: string;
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

interface DatabaseSchema {
  merchants: MerchantStore[];
  sessions: CheckoutSession[];
  paymentLinks?: PaymentLink[];
}

export const DEFAULT_SESSION_TTL_MINUTES = 15;

export class SolifyStoreDB {
  private data: DatabaseSchema = { merchants: [], sessions: [], paymentLinks: [] };

  constructor() {
    this.load();
    this.ensureDemoMerchant();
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
            paymentLinks: Array.isArray(parsed.paymentLinks) ? parsed.paymentLinks : [],
          };
        }
      }
    } catch {
      this.data = { merchants: [], sessions: [], paymentLinks: [] };
    }
  }

  private save() {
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
      amountUsd: number;
      itemName: string;
      itemDescription?: string;
      orderId?: string;
      successUrl?: string;
      expiresInMinutes?: number;
    }
  ): CheckoutSession {
    const now = Date.now();
    const ttlMinutes = Math.min(1440, Math.max(1, input.expiresInMinutes ?? DEFAULT_SESSION_TTL_MINUTES));
    const atomic = BigInt(Math.round(input.amountUsd * 1_000_000)).toString();
    const session: CheckoutSession = {
      id: `cs_${crypto.randomBytes(8).toString("hex")}`,
      merchantId: merchant.id,
      merchantName: merchant.name,
      solanaSettlementWallet: merchant.solanaSettlementWallet,
      itemName: input.itemName.trim(),
      itemDescription: input.itemDescription?.trim() || undefined,
      orderId: input.orderId?.trim() || undefined,
      amountUsd: Number(input.amountUsd.toFixed(2)),
      amountUsdcAtomic: atomic,
      successUrl: input.successUrl?.trim() || undefined,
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

  public updateSessionPayment(
    sessionId: string,
    status: CheckoutSession["status"],
    payment: CheckoutSession["payment"]
  ): CheckoutSession | undefined {
    const s = this.data.sessions.find((item) => item.id === sessionId);
    if (!s) return undefined;
    s.status = status;
    s.payment = payment;
    this.save();
    return s;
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
}
