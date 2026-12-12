export interface ChainInfo {
  chainId: number;
  name: string;
  vm: "evm" | "solana";
  nativeSymbol: string;
  nativeDecimals: number;
  logoUri?: string;
  bridges: string[];
}

export interface BridgeToken {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  isNative?: boolean;
  logoURI?: string;
  priceUsd?: number | string | null;
}

export interface TrendingToken {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  priceUsd: number | null;
  priceChange24hPct: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  logoURI?: string;
  coingeckoUrl?: string;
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

export interface ProductWithInventory {
  id: string;
  merchantId: string;
  name: string;
  description?: string;
  sku?: string;
  amountUsd: number;
  stock: number | null;
  soldCount: number;
  reservedCount: number;
  availableStock: number | null;
  inStock: boolean;
  maxPerOrder?: number;
  active: boolean;
  createdAt: string;
}

export interface PaymentLinkItem {
  id: string;
  title: string;
  description?: string;
  amountUsd: number;
  active: boolean;
  url: string;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  event: string;
  url: string;
  ok: boolean;
  statusCode?: number;
  attempts: number;
  durationMs: number;
  error?: string;
  createdAt: string;
}

export interface OwnedStore {
  id: string;
  name: string;
  description: string;
  solanaSettlementWallet: string;
  publishableKey: string;
  secretKey: string;
  webhookUrl?: string;
  stats: {
    totalSessions: number;
    paidOrders: number;
    totalSettledUsdc: number;
  };
  paymentLinks: PaymentLinkItem[];
  products: ProductWithInventory[];
  sessions: CheckoutSession[];
  webhookDeliveries: WebhookDelivery[];
}

export interface QuoteResult {
  sessionId: string;
  routeType: string;
  routeLabel: string;
  payChain: { chainId: number; name: string; vm: "evm" | "solana" };
  payToken: { symbol: string; name: string; address: string; decimals: number; isNative?: boolean; logoURI?: string };
  settlement: {
    chainId: number;
    chainName: string;
    tokenSymbol: "USDC";
    tokenMint: string;
    merchantWallet: string;
    targetUsdcFormatted: string;
  };
  estimatedPayAmountFormatted: string;
  estimatedPayAmountAtomic: string;
  estimatedDurationText: string;
  coingecko: {
    priceUsd: number | null;
    priceChange24hPct: number | null;
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    lowLiquidityWarning: boolean;
  };
  steps: Array<{
    stepNumber: number;
    kind: string;
    title: string;
    chainName: string;
    protocol: string;
    detail: string;
  }>;
  execution: {
    kind: string;
    approvalRequired?: boolean;
    approvalTx?: { to: string; data: string; value?: string };
    preSwap?: { transaction: { to: string; data: string; value?: string; gasLimit?: string } };
    evmTransaction?: { to: string; data: string; value?: string; gasLimit?: string };
    solanaSerializedTx?: string;
    hops?: Array<{
      hopNumber: number;
      fromChain: string;
      toChain: string;
      aggregator: string;
      estimatedOutput: string;
      durationText: string;
      approvalAddress?: string;
      transactionRequest?: { to: string; data: string; value?: string; gasLimit?: string };
    }>;
  };
}

export async function cachedFetchJson<T>(url: string, ttlMs: number): Promise<T> {
  const key = `solify_cache:${url}`;
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.exp > Date.now() && parsed.data) {
        return parsed.data as T;
      }
    }
  } catch {
    // ignore storage errors
  }
  const res = await fetch(url);
  const data = await res.json();
  if (res.ok) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ exp: Date.now() + ttlMs, data }));
    } catch {
      // ignore quota errors
    }
  }
  return data as T;
}

export function shortAddr(addr?: string | null): string {
  if (!addr) return "-";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 5)}…${addr.slice(-4)}`;
}

export function fmtUsd(n?: number | null): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toExponential(2)}`;
}
