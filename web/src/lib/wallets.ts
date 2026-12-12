export interface SolanaAdapter {
  id: string;
  name: string;
  icon: string;
  kind: "standard" | "legacy";
  provider?: any;
  standardWallet?: any;
}

export interface EvmAdapter {
  id: string;
  name: string;
  icon: string;
  provider: any;
}

const standardWallets: any[] = [];
const eip6963Providers: Array<{ info: any; provider: any }> = [];

if (typeof window !== "undefined") {
  const register = (wallet: any) => {
    if (!wallet || !wallet.name) return;
    if (!standardWallets.some((w) => w.name === wallet.name)) {
      standardWallets.push(wallet);
    }
  };
  try {
    window.addEventListener("wallet-standard:register-wallet", (event: any) => {
      event?.detail?.({ register });
    });
    window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: { register } }));
  } catch {
    // ignore
  }
  try {
    window.addEventListener("eip6963:announceProvider", (event: any) => {
      const detail = event?.detail;
      if (!detail?.provider) return;
      if (!eip6963Providers.some((p) => p.info?.uuid === detail.info?.uuid)) {
        eip6963Providers.push(detail);
      }
    });
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  } catch {
    // ignore
  }
}

export function discoverSolanaWallets(): SolanaAdapter[] {
  const w = window as any;
  const found: SolanaAdapter[] = [];
  const seen = new Set<string>();

  for (const sw of standardWallets) {
    const chains: string[] = sw.chains || [];
    const isSol = chains.some((c) => c.startsWith("solana:")) || sw.features?.["solana:signMessage"];
    if (!isSol) continue;
    const key = sw.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      id: `std_${key}`,
      name: sw.name,
      icon: sw.icon || "/wallets/phantom.png",
      kind: "standard",
      standardWallet: sw,
    });
  }

  const legacy: Array<{ name: string; icon: string; provider: any }> = [
    { name: "Phantom", icon: "/wallets/phantom.png", provider: w.phantom?.solana || (w.solana?.isPhantom ? w.solana : null) },
    { name: "Solflare", icon: "/wallets/solflare.png", provider: w.solflare },
    { name: "Backpack", icon: "/wallets/backpack.png", provider: w.backpack?.solana || w.xnft?.solana },
    { name: "OKX Wallet", icon: "/wallets/okx.png", provider: w.okxwallet?.solana },
    { name: "Coinbase Wallet", icon: "/wallets/coinbase.png", provider: w.coinbaseSolana },
  ];

  for (const item of legacy) {
    if (!item.provider) continue;
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      id: `leg_${key}`,
      name: item.name,
      icon: item.icon,
      kind: "legacy",
      provider: item.provider,
    });
  }

  return found;
}

export function discoverEvmWallets(): EvmAdapter[] {
  const w = window as any;
  const found: EvmAdapter[] = [];
  const seen = new Set<string>();

  for (const item of eip6963Providers) {
    const name = item.info?.name || "EVM Wallet";
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      id: `eip_${item.info?.uuid || key}`,
      name,
      icon: item.info?.icon || "/wallets/metamask.png",
      provider: item.provider,
    });
  }

  if (found.length === 0 && w.ethereum) {
    const providers = Array.isArray(w.ethereum.providers) ? w.ethereum.providers : [w.ethereum];
    for (const p of providers) {
      const name = p.isRabby
        ? "Rabby"
        : p.isMetaMask
          ? "MetaMask"
          : p.isOkxWallet
            ? "OKX Wallet"
            : p.isCoinbaseWallet
              ? "Coinbase Wallet"
              : "Browser EVM Wallet";
      const icon = p.isRabby
        ? "/wallets/rabby.png"
        : p.isOkxWallet
          ? "/wallets/okx.png"
          : p.isCoinbaseWallet
            ? "/wallets/coinbase.png"
            : "/wallets/metamask.png";
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ id: `eth_${key}`, name, icon, provider: p });
    }
  }

  return found;
}

export function bytesToBase64(bytes: Uint8Array | ArrayBuffer): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function signInWithSolanaAdapter(adapter: SolanaAdapter): Promise<{
  token: string;
  wallet: string;
  expiresAt: string;
}> {
  let pubkey = "";
  let standardAccount: any = null;

  if (adapter.kind === "standard") {
    const connectFeature = adapter.standardWallet.features["standard:connect"];
    const res = await connectFeature.connect();
    standardAccount = res?.accounts?.[0] || adapter.standardWallet.accounts?.[0];
    if (!standardAccount) throw new Error(`No Solana account returned from ${adapter.name}`);
    pubkey = standardAccount.address;
  } else {
    const resp = await adapter.provider.connect();
    pubkey = resp?.publicKey?.toString?.() || adapter.provider.publicKey?.toString?.() || "";
    if (!pubkey) throw new Error(`Could not read public key from ${adapter.name}`);
  }

  const nonceRes = await fetch("/api/v1/auth/nonce", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ walletAddress: pubkey }),
  });
  const nonceData = await nonceRes.json();
  if (!nonceRes.ok || !nonceData.message) {
    throw new Error(nonceData.error || "Failed to request sign-in challenge");
  }

  const encodedMsg = new TextEncoder().encode(nonceData.message);
  let sigBytes: Uint8Array;

  if (adapter.kind === "standard") {
    const signFeature = adapter.standardWallet.features["solana:signMessage"];
    if (!signFeature) throw new Error(`${adapter.name} does not support solana:signMessage`);
    const outputs = await signFeature.signMessage({ account: standardAccount, message: encodedMsg });
    const first = Array.isArray(outputs) ? outputs[0] : outputs;
    sigBytes = first?.signature;
    if (!sigBytes) throw new Error("Wallet did not return a signature");
  } else {
    const signed = await adapter.provider.signMessage(encodedMsg, "utf8");
    sigBytes = signed?.signature ? signed.signature : signed;
  }

  const verifyRes = await fetch("/api/v1/auth/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      walletAddress: pubkey,
      signatureBase64: bytesToBase64(sigBytes),
      message: nonceData.message,
    }),
  });
  const verifyData = await verifyRes.json();
  if (!verifyRes.ok || !verifyData.token) {
    throw new Error(verifyData.error || "Signature verification failed");
  }

  return verifyData;
}
