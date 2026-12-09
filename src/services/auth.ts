import crypto from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";

interface NonceEntry {
  wallet: string;
  nonce: string;
  message: string;
  expiresAt: number;
}

interface AuthSession {
  token: string;
  wallet: string;
  createdAt: number;
  expiresAt: number;
}

export class SolanaWalletAuth {
  private readonly nonces = new Map<string, NonceEntry>();
  private readonly sessions = new Map<string, AuthSession>();
  private static readonly NONCE_TTL_MS = 5 * 60 * 1000;
  private static readonly SESSION_TTL_MS = 24 * 60 * 60 * 1000;

  public issueChallenge(walletAddress: string): { nonce: string; message: string; expiresAt: string } {
    const clean = walletAddress.trim();
    const pk = new PublicKey(clean);
    if (!PublicKey.isOnCurve(pk.toBytes())) {
      throw new Error("Invalid Solana public key");
    }

    const nonce = crypto.randomBytes(16).toString("hex");
    const issuedAt = new Date().toISOString();
    const message = [
      "Sign in to Solify Merchant Console",
      "",
      `Wallet: ${clean}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAt}`,
      "",
      "This request does not trigger a blockchain transaction or cost any gas.",
    ].join("\n");

    const expiresAt = Date.now() + SolanaWalletAuth.NONCE_TTL_MS;
    this.nonces.set(clean, { wallet: clean, nonce, message, expiresAt });

    return { nonce, message, expiresAt: new Date(expiresAt).toISOString() };
  }

  public verifySignature(params: {
    walletAddress: string;
    signatureBase64: string;
  }): { token: string; wallet: string; expiresAt: string } {
    const clean = params.walletAddress.trim();
    const entry = this.nonces.get(clean);
    if (!entry || Date.now() > entry.expiresAt) {
      this.nonces.delete(clean);
      throw new Error("Sign-in challenge expired. Please try connecting again.");
    }

    const pk = new PublicKey(clean);
    const sigBytes = Buffer.from(params.signatureBase64, "base64");
    const msgBytes = new TextEncoder().encode(entry.message);

    if (sigBytes.length !== 64) {
      throw new Error("Invalid Ed25519 signature length.");
    }

    const valid = nacl.sign.detached.verify(msgBytes, new Uint8Array(sigBytes), pk.toBytes());
    if (!valid) {
      throw new Error("Solana wallet signature verification failed.");
    }

    // Consume one-time nonce
    this.nonces.delete(clean);

    const token = `solify_sess_${crypto.randomBytes(24).toString("hex")}`;
    const now = Date.now();
    const expiresAt = now + SolanaWalletAuth.SESSION_TTL_MS;
    this.sessions.set(token, { token, wallet: clean, createdAt: now, expiresAt });

    return { token, wallet: clean, expiresAt: new Date(expiresAt).toISOString() };
  }

  public verifyBearer(authHeader?: string): string | null {
    if (!authHeader) return null;
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : authHeader.trim();
    if (!token) return null;
    const sess = this.sessions.get(token);
    if (!sess) return null;
    if (Date.now() > sess.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return sess.wallet;
  }

  public revoke(authHeader?: string) {
    if (!authHeader) return;
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : authHeader.trim();
    if (token) this.sessions.delete(token);
  }
}
