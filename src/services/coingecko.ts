import { config } from "../config.js";

/**
 * CoinGecko Onchain / GeckoTerminal network slug mapping by EVM/SVM chainId.
 * Powers live long-tail token discovery, pricing, logos, and liquidity checks.
 */
export const COINGECKO_NETWORK_SLUGS: Record<number, string> = {
  101: "solana",
  1: "eth",
  8453: "base",
  42161: "arbitrum",
  10: "optimism",
  137: "polygon_pos",
  56: "bsc",
  43114: "avax",
  8217: "kaia",
  59144: "linea",
  324: "zksync",
  534352: "scroll",
  5000: "mantle",
  80094: "berachain",
  146: "sonic",
  130: "unichain",
  169: "manta-pacific",
  100: "xdai",
  42220: "celo",
  25: "cro",
  1329: "sei-evm",
  34443: "mode",
  2020: "ronin",
  7777777: "zora-network",
  480: "world-chain",
  1868: "soneium",
  2741: "abstract",
  57073: "ink",
  999: "hyperevm",
};

const NATIVE_COINGECKO_IDS: Record<number, string> = {
  101: "solana",
  1: "ethereum",
  8453: "ethereum",
  42161: "ethereum",
  10: "ethereum",
  137: "polygon-ecosystem-token",
  56: "binancecoin",
  43114: "avalanche-2",
  8217: "kaia",
  59144: "ethereum",
  324: "ethereum",
  534352: "ethereum",
  5000: "mantle",
  80094: "berachain-bera",
  146: "sonic-3",
  130: "ethereum",
  169: "ethereum",
  100: "xdai",
  42220: "celo",
  25: "crypto-com-chain",
  1329: "sei-network",
};

export interface CoinGeckoLongTailToken {
  chainId: number;
  network: string;
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  priceUsd: number;
  priceChange24hPct: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  fdvUsd: number | null;
  logoURI?: string;
  poolAddress?: string;
  dexName?: string;
  coingeckoUrl?: string;
  source: "coingecko_onchain" | "coingecko_simple";
}

export class CoinGeckoService {
  private readonly trendingCache = new Map<number, { fetchedAt: number; data: CoinGeckoLongTailToken[] }>();
  private readonly tokenCache = new Map<string, { fetchedAt: number; data: CoinGeckoLongTailToken | null }>();
  private readonly nativePriceCache = new Map<string, { fetchedAt: number; priceUsd: number }>();
  private static readonly CACHE_TTL_MS = 2 * 60 * 1000; // 2 min cache to respect CoinGecko rate limits

  private getCoreConfig(): { baseUrl: string; headers: Record<string, string> } {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (config.coingeckoPlan === "pro" && config.coingeckoApiKey) {
      headers["x-cg-pro-api-key"] = config.coingeckoApiKey;
      return { baseUrl: "https://pro-api.coingecko.com/api/v3", headers };
    }
    if (config.coingeckoApiKey) {
      headers["x-cg-demo-api-key"] = config.coingeckoApiKey;
    }
    return { baseUrl: "https://api.coingecko.com/api/v3", headers };
  }

  private getOnchainConfig(): { baseUrl: string; headers: Record<string, string> } {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (config.coingeckoPlan === "pro" && config.coingeckoApiKey) {
      headers["x-cg-pro-api-key"] = config.coingeckoApiKey;
      return { baseUrl: "https://pro-api.coingecko.com/api/v3/onchain", headers };
    }
    if (config.coingeckoPlan === "demo" && config.coingeckoApiKey) {
      headers["x-cg-demo-api-key"] = config.coingeckoApiKey;
      return { baseUrl: "https://api.coingecko.com/api/v3/onchain", headers };
    }
    // Keyless mode: GeckoTerminal public API (same schema, no 401)
    return { baseUrl: "https://api.geckoterminal.com/api/v2", headers };
  }

  private async fetchJson(url: string, headers: Record<string, string>, timeoutMs = 8000): Promise<any | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers, signal: ctrl.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetch live trending long-tail pools & tokens on a chain via CoinGecko Onchain API.
   */
  public async getTrendingLongTailTokens(chainId: number, limit = 12): Promise<CoinGeckoLongTailToken[]> {
    const network = COINGECKO_NETWORK_SLUGS[chainId];
    if (!network) return [];

    const now = Date.now();
    const cached = this.trendingCache.get(chainId);
    if (cached && now - cached.fetchedAt < CoinGeckoService.CACHE_TTL_MS) {
      return cached.data.slice(0, limit);
    }

    const { baseUrl, headers } = this.getOnchainConfig();
    const json = await this.fetchJson(
      `${baseUrl}/networks/${network}/trending_pools?include=base_token,dex&page=1`,
      headers
    );
    if (!json || !Array.isArray(json.data)) return [];

    const includedTokens = new Map<string, any>();
    const includedDexes = new Map<string, string>();
    for (const inc of json.included || []) {
      if (inc.type === "token" && inc.id) includedTokens.set(inc.id, inc.attributes || {});
      if (inc.type === "dex" && inc.id) includedDexes.set(inc.id, inc.attributes?.name || inc.id);
    }

    const seen = new Set<string>();
    const results: CoinGeckoLongTailToken[] = [];

    for (const pool of json.data) {
      const attrs = pool.attributes || {};
      const baseTokenId = pool.relationships?.base_token?.data?.id;
      const dexId = pool.relationships?.dex?.data?.id;
      const tokAttrs = baseTokenId ? includedTokens.get(baseTokenId) : null;
      if (!tokAttrs?.address || !tokAttrs?.symbol) continue;

      const addrKey = String(tokAttrs.address).toLowerCase();
      if (seen.has(addrKey)) continue;
      seen.add(addrKey);

      const priceUsd = Number(attrs.base_token_price_usd || 0);
      if (!Number.isFinite(priceUsd) || priceUsd <= 0) continue;

      const liqUsd = Number(attrs.reserve_in_usd || 0);
      const vol24h = Number(attrs.volume_usd?.h24 || 0);
      const change24h = attrs.price_change_percentage?.h24 != null ? Number(attrs.price_change_percentage.h24) : null;
      const fdvUsd = attrs.fdv_usd != null ? Number(attrs.fdv_usd) : null;

      results.push({
        chainId,
        network,
        address: String(tokAttrs.address),
        symbol: String(tokAttrs.symbol),
        name: String(tokAttrs.name || tokAttrs.symbol),
        decimals: typeof tokAttrs.decimals === "number" ? tokAttrs.decimals : chainId === 101 ? 9 : 18,
        priceUsd,
        priceChange24hPct: Number.isFinite(change24h) ? change24h : null,
        volume24hUsd: Number.isFinite(vol24h) ? vol24h : null,
        liquidityUsd: Number.isFinite(liqUsd) ? liqUsd : null,
        fdvUsd: Number.isFinite(fdvUsd) ? fdvUsd : null,
        logoURI:
          typeof tokAttrs.image_url === "string" && tokAttrs.image_url.startsWith("http")
            ? tokAttrs.image_url
            : undefined,
        poolAddress: attrs.address ? String(attrs.address) : undefined,
        dexName: dexId ? includedDexes.get(dexId) : undefined,
        coingeckoUrl: `https://www.geckoterminal.com/${network}/pools/${attrs.address || ""}`,
        source: "coingecko_onchain",
      });
    }

    this.trendingCache.set(chainId, { fetchedAt: now, data: results });
    return results.slice(0, limit);
  }

  /**
   * Search ANY long-tail token by name, symbol, or contract address on CoinGecko Pro Onchain API.
   */
  public async searchLongTailTokens(chainId: number, query: string, limit = 8): Promise<CoinGeckoLongTailToken[]> {
    const network = COINGECKO_NETWORK_SLUGS[chainId];
    const clean = query.trim();
    if (!network || !clean) return [];

    // If looks like a contract address, try direct token lookup first
    if (clean.length >= 32 && !clean.includes(" ")) {
      const direct = await this.lookupLongTailToken(chainId, clean);
      if (direct) return [direct];
    }

    const { baseUrl, headers } = this.getOnchainConfig();
    const json = await this.fetchJson(
      `${baseUrl}/search/pools?query=${encodeURIComponent(clean)}&network=${network}&include=base_token,dex&page=1`,
      headers
    );
    if (!json || !Array.isArray(json.data)) return [];

    const includedTokens = new Map<string, any>();
    const includedDexes = new Map<string, string>();
    for (const inc of json.included || []) {
      if (inc.type === "token" && inc.id) includedTokens.set(inc.id, inc.attributes || {});
      if (inc.type === "dex" && inc.id) includedDexes.set(inc.id, inc.attributes?.name || inc.id);
    }

    const seen = new Set<string>();
    const results: CoinGeckoLongTailToken[] = [];
    for (const pool of json.data) {
      const attrs = pool.attributes || {};
      const baseTokenId = pool.relationships?.base_token?.data?.id;
      const dexId = pool.relationships?.dex?.data?.id;
      const tokAttrs = baseTokenId ? includedTokens.get(baseTokenId) : null;
      if (!tokAttrs?.address || !tokAttrs?.symbol) continue;

      const addrKey = String(tokAttrs.address).toLowerCase();
      if (seen.has(addrKey)) continue;
      seen.add(addrKey);

      const priceUsd = Number(attrs.base_token_price_usd || 0);
      if (!Number.isFinite(priceUsd) || priceUsd <= 0) continue;

      results.push({
        chainId,
        network,
        address: String(tokAttrs.address),
        symbol: String(tokAttrs.symbol),
        name: String(tokAttrs.name || tokAttrs.symbol),
        decimals: typeof tokAttrs.decimals === "number" ? tokAttrs.decimals : chainId === 101 ? 9 : 18,
        priceUsd,
        priceChange24hPct: attrs.price_change_percentage?.h24 != null ? Number(attrs.price_change_percentage.h24) : null,
        volume24hUsd: attrs.volume_usd?.h24 != null ? Number(attrs.volume_usd.h24) : null,
        liquidityUsd: attrs.reserve_in_usd != null ? Number(attrs.reserve_in_usd) : null,
        fdvUsd: attrs.fdv_usd != null ? Number(attrs.fdv_usd) : null,
        logoURI:
          typeof tokAttrs.image_url === "string" && tokAttrs.image_url.startsWith("http")
            ? tokAttrs.image_url
            : undefined,
        poolAddress: attrs.address ? String(attrs.address) : undefined,
        dexName: dexId ? includedDexes.get(dexId) : undefined,
        coingeckoUrl: `https://www.geckoterminal.com/${network}/pools/${attrs.address || ""}`,
        source: "coingecko_onchain",
      });
      if (results.length >= limit) break;
    }
    return results;
  }

  /**
   * Look up ANY long-tail token by contract address via CoinGecko Onchain API.
   * Returns live price, liquidity, 24h volume, decimals, and verified logo.
   */
  public async lookupLongTailToken(chainId: number, address: string): Promise<CoinGeckoLongTailToken | null> {
    const network = COINGECKO_NETWORK_SLUGS[chainId];
    if (!network) return null;

    const cleanAddr = address.trim();
    const cacheKey = `${chainId}:${cleanAddr.toLowerCase()}`;
    const now = Date.now();
    const cached = this.tokenCache.get(cacheKey);
    if (cached && now - cached.fetchedAt < CoinGeckoService.CACHE_TTL_MS) {
      return cached.data;
    }

    const { baseUrl, headers } = this.getOnchainConfig();
    const json = await this.fetchJson(
      `${baseUrl}/networks/${network}/tokens/${encodeURIComponent(cleanAddr)}?include=top_pools`,
      headers
    );
    const attrs = json?.data?.attributes;
    if (!attrs?.symbol) {
      this.tokenCache.set(cacheKey, { fetchedAt: now, data: null });
      return null;
    }

    const topPool = (json.included || []).find((i: any) => i.type === "pool")?.attributes;
    const priceUsd = Number(attrs.price_usd || topPool?.base_token_price_usd || 0);
    const liqUsd = Number(attrs.total_reserve_in_usd || topPool?.reserve_in_usd || 0);
    const vol24h = Number(attrs.volume_usd?.h24 || topPool?.volume_usd?.h24 || 0);
    const change24h = topPool?.price_change_percentage?.h24 != null ? Number(topPool.price_change_percentage.h24) : null;
    const fdvUsd = attrs.fdv_usd != null ? Number(attrs.fdv_usd) : null;

    const result: CoinGeckoLongTailToken = {
      chainId,
      network,
      address: String(attrs.address || cleanAddr),
      symbol: String(attrs.symbol),
      name: String(attrs.name || attrs.symbol),
      decimals: typeof attrs.decimals === "number" ? attrs.decimals : chainId === 101 ? 9 : 18,
      priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
      priceChange24hPct: Number.isFinite(change24h) ? change24h : null,
      volume24hUsd: Number.isFinite(vol24h) ? vol24h : null,
      liquidityUsd: Number.isFinite(liqUsd) ? liqUsd : null,
      fdvUsd: Number.isFinite(fdvUsd) ? fdvUsd : null,
      logoURI:
        typeof attrs.image_url === "string" && attrs.image_url.startsWith("http")
          ? attrs.image_url
          : undefined,
      poolAddress: topPool?.address ? String(topPool.address) : undefined,
      coingeckoUrl: `https://www.geckoterminal.com/${network}/tokens/${encodeURIComponent(cleanAddr)}`,
      source: "coingecko_onchain",
    };

    this.tokenCache.set(cacheKey, { fetchedAt: now, data: result });
    return result;
  }

  /**
   * Fetch native gas token USD price via CoinGecko /simple/price.
   */
  public async getNativeTokenPriceUsd(chainId: number): Promise<number | null> {
    const cgId = NATIVE_COINGECKO_IDS[chainId];
    if (!cgId) return null;

    const now = Date.now();
    const cached = this.nativePriceCache.get(cgId);
    if (cached && now - cached.fetchedAt < CoinGeckoService.CACHE_TTL_MS) {
      return cached.priceUsd;
    }

    const { baseUrl, headers } = this.getCoreConfig();
    const json = await this.fetchJson(
      `${baseUrl}/simple/price?ids=${encodeURIComponent(cgId)}&vs_currencies=usd`,
      headers
    );
    const price = Number(json?.[cgId]?.usd || 0);
    if (!Number.isFinite(price) || price <= 0) return null;

    this.nativePriceCache.set(cgId, { fetchedAt: now, priceUsd: price });
    return price;
  }
}
