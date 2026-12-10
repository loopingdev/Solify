import crypto from "node:crypto";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const SOLANA_CHAIN_ID = 101;
export const SOLANA_USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOLANA_USDC_DECIMALS = 6;

const databaseUrl = (process.env.DATABASE_URL || "").trim() || undefined;
const derivedAuthSecret =
  (process.env.AUTH_SECRET || "").trim() ||
  (databaseUrl ? crypto.createHash("sha256").update(`solify-auth:${databaseUrl}`).digest("hex") : "solify-local-dev-auth-secret");

export const config = {
  port: Number(process.env.PORT || 4200),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4200}`).replace(/\/$/, ""),
  dataFilePath: path.resolve(process.cwd(), process.env.DATA_FILE_PATH || "./data/solify.json"),
  databaseUrl,
  cronSecret: (process.env.CRON_SECRET || "").trim() || undefined,
  authSecret: derivedAuthSecret,
  isVercel: Boolean(process.env.VERCEL),
  coingeckoPlan: (process.env.COINGECKO_API_PLAN || process.env.COINGECKO_PLAN || "keyless").toLowerCase() as
    | "keyless"
    | "demo"
    | "pro",
  coingeckoApiKey: (process.env.COINGECKO_API_KEY || "").trim() || undefined,
  lifiApiKey: (process.env.LIFI_API_KEY || "").trim() || undefined,
  jupiterApiKey: (process.env.JUPITER_API_KEY || "").trim() || undefined,
  solanaRpcUrl: (process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com").trim(),
};
