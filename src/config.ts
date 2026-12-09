import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const SOLANA_CHAIN_ID = 101;
export const SOLANA_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOLANA_USDC_DECIMALS = 6;

export const config = {
  port: Number(process.env.PORT || 4200),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4200}`).replace(/\/$/, ""),
  dataFilePath: path.resolve(process.cwd(), process.env.DATA_FILE_PATH || "./data/solify.json"),
  coingeckoPlan: (process.env.COINGECKO_API_PLAN || process.env.COINGECKO_PLAN || "keyless").toLowerCase() as
    | "keyless"
    | "demo"
    | "pro",
  coingeckoApiKey: (process.env.COINGECKO_API_KEY || "").trim() || undefined,
  lifiApiKey: (process.env.LIFI_API_KEY || "").trim() || undefined,
  jupiterApiKey: (process.env.JUPITER_API_KEY || "").trim() || undefined,
  solanaRpcUrl: (process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com").trim(),
};
