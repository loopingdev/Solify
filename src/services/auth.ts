import crypto from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import { config } from "../config.js";

interface NonceEntry {
  wallet: string;
  nonce: string;
  message: string;
  expiresAt: number;
}

export class SolanaWalletAuth {
  private readonly nonces = new Map<string, NonceEntry>();
  private readonly revokedTokens = new Set<string>();
  private static readonly NONCE_TTL_MS = 5 * 60 * 1000;
  private static readonly SESSION_TTL_MS = 24 * 60 * 60 * 1000;

  private signHmac(input: string): string {
    return crypto.createHmac("sha256", config.authSecret).update(input).digest("hex");
  }

  private buildMessage(wallet: string, nonce: string, issuedAt: string): string {
    return [
      "Sign in to Solify Merchant Console",
      "",
      `Wallet: ${wallet}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAt}`,
      "",
      "This request does not trigger a blockchain transaction or cost any gas.",
    ].join("\n");
  }

  public issueChallenge(walletAddress: string): { nonce: string; message: string; expiresAt: string } {
    const clean = walletAddress.trim();
    const pk = new PublicKey(clean);
    if (!PublicKey.isOnCurve(pk.toBytes())) {
      throw new Error("Invalid Solana public key");
    }

    const expiresAt = Date.now() + SolanaWalletAuth.NONCE_TTL_MS;
    const rand = crypto.randomBytes(10).toString("hex");
    const sig = this.signHmac(`nonce:${clean}:${rand}:${expiresAt}`).slice(0, 20);
    // Stateless signed nonce works across multiple Vercel serverless instances
    const nonce = `${rand}.${expiresAt}.${sig}`;
    const issuedAt = new Date().toISOString();
    const message = this.buildMessage(clean, nonce, issuedAt);

    this.nonces.set(clean, { wallet: clean, nonce, message, expiresAt });
    return { nonce, message, expiresAt: new Date(expiresAt).toISOString() };
  }

  private verifyStatelessChallengeMessage(wallet: string, message: string): boolean {
    const walletMatch = message.match(/^Wallet:\s*(.+)$/m);
    const nonceMatch = message.match(/^Nonce:\s*(.+)$/m);
    if (!walletMatch || !nonceMatch) return false;
    if (walletMatch[1].trim() !== wallet) return false;
    const parts = nonceMatch[1].trim().split(".");
    if (parts.length !== 3) return false;
    const [rand, expStr, providedSig] = parts;
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || Date.now() > expMs) return false;
    const expectedSig = this.signHmac(`nonce:${wallet}:${rand}:${expMs}`).slice(0, 20);
    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  public verifySignature(params: {
    walletAddress: string;
    signatureBase64: string;
    message?: string;
  }): { token: string; wallet: string; expiresAt: string } {
    const clean = params.walletAddress.trim();
    const entry = this.nonces.get(clean);
    let messageToVerify: string | null = null;

    if (entry && Date.now() <= entry.expiresAt) {
      messageToVerify = entry.message;
    } else if (params.message && this.verifyStatelessChallengeMessage(clean, params.message)) {
      messageToVerify = params.message;
    }

    if (!messageToVerify) {
      this.nonces.delete(clean);
      throw new Error("Sign-in challenge expired. Please try connecting again.");
    }

    const pk = new PublicKey(clean);
    const sigBytes = Buffer.from(params.signatureBase64, "base64");
    const msgBytes = new TextEncoder().encode(messageToVerify);

    if (sigBytes.length !== 64) {
      throw new Error("Invalid Ed25519 signature length.");
    }

    const valid = nacl.sign.detached.verify(msgBytes, new Uint8Array(sigBytes), pk.toBytes());
    if (!valid) {
      throw new Error("Solana wallet signature verification failed.");
    }

    this.nonces.delete(clean);

    // Issue stateless HMAC-SHA256 signed bearer token (works across all serverless instances)
    const expiresAt = Date.now() + SolanaWalletAuth.SESSION_TTL_MS;
    const walletB64 = Buffer.from(clean, "utf8").toString("base64url");
    const payload = `solify_v1.${walletB64}.${expiresAt}`;
    const sig = this.signHmac(payload);
    const token = `${payload}.${sig}`;

    return { token, wallet: clean, expiresAt: new Date(expiresAt).toISOString() };
  }

  public verifyBearer(authHeader?: string): string | null {
    if (!authHeader) return null;
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : authHeader.trim();
    if (!token || this.revokedTokens.has(token)) return null;

    const parts = token.split(".");
    if (parts.length !== 4 || parts[0] !== "solify_v1") return null;
    const [prefix, walletB64, expStr, providedSig] = parts;
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || Date.now() > expMs) return null;

    const expectedSig = this.signHmac(`${prefix}.${walletB64}.${expStr}`);
    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    try {
      return Buffer.from(walletB64, "base64url").toString("utf8");
    } catch {
      return null;
    }
  }

  public revoke(authHeader?: string) {
    if (!authHeader) return;
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : authHeader.trim();
    if (token) this.revokedTokens.add(token);
  }
}
