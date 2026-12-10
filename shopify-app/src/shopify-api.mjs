import crypto from "node:crypto";

const API_VERSION = process.env.SHOPIFY_API_VERSION || "2025-01";

export function isValidShopDomain(shop) {
  return typeof shop === "string" && /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shop.trim());
}

/**
 * Verifies Shopify OAuth query HMAC (`?code=...&hmac=...&shop=...&timestamp=...`).
 */
export function verifyShopifyOAuthHmac(searchParams, apiSecret) {
  if (!apiSecret) return false;
  const hmac = searchParams.get("hmac");
  if (!hmac) return false;
  const entries = [];
  for (const [k, v] of searchParams.entries()) {
    if (k === "hmac" || k === "signature") continue;
    entries.push(`${k}=${v}`);
  }
  entries.sort();
  const message = entries.join("&");
  const digest = crypto.createHmac("sha256", apiSecret).update(message).digest("hex");
  const a = Buffer.from(hmac);
  const b = Buffer.from(digest);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Shopify App Proxy signature (`?shop=...&path_prefix=...&timestamp=...&signature=...`).
 */
export function verifyShopifyAppProxySignature(searchParams, apiSecret) {
  if (!apiSecret) return false;
  const sig = searchParams.get("signature");
  if (!sig) return false;
  const entries = [];
  for (const [k, v] of searchParams.entries()) {
    if (k === "signature") continue;
    entries.push(`${k}=${v}`);
  }
  entries.sort();
  const digest = crypto.createHmac("sha256", apiSecret).update(entries.join("")).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(digest);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verifies a Shopify App Bridge Session Token (HS256 JWT) signed with SHOPIFY_API_SECRET.
 * Returns { shop, sub, exp } on success or null on failure.
 */
export function verifyShopifySessionToken(authHeaderOrToken, apiKey, apiSecret) {
  if (!authHeaderOrToken || !apiKey || !apiSecret) return null;
  const token = authHeaderOrToken.startsWith("Bearer ")
    ? authHeaderOrToken.slice(7).trim()
    : authHeaderOrToken.trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", apiSecret)
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    if (header.alg !== "HS256") return null;
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== apiKey) return null;
    if (typeof payload.exp === "number" && nowSec >= payload.exp) return null;
    if (typeof payload.nbf === "number" && nowSec < payload.nbf - 5) return null;
    const destHost = typeof payload.dest === "string" ? new URL(payload.dest).hostname : "";
    if (!isValidShopDomain(destHost)) return null;
    return { shop: destHost, sub: payload.sub || null, exp: payload.exp || null };
  } catch {
    return null;
  }
}

/**
 * Verifies Shopify webhook header `X-Shopify-Hmac-Sha256` (base64).
 */
export function verifyShopifyWebhookHmac(rawBody, hmacHeader, apiSecret) {
  if (!apiSecret || !hmacHeader) return false;
  const digest = crypto.createHmac("sha256", apiSecret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(hmacHeader);
  const b = Buffer.from(digest);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Solify webhook header `X-Solify-Signature: t=...,v1=...` (hex).
 */
export function verifySolifyWebhookSignature(rawBody, sigHeader, secretKey) {
  if (!sigHeader || !secretKey) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map((p) => {
      const idx = p.indexOf("=");
      return idx > 0 ? [p.slice(0, idx).trim(), p.slice(idx + 1).trim()] : [p.trim(), ""];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(`${parts.t}.${rawBody}`)
    .digest("hex");
  const a = Buffer.from(parts.v1);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function exchangeShopifyAccessToken({ shop, code, apiKey, apiSecret }) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: apiKey, client_secret: apiSecret, code }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to exchange Shopify OAuth token");
  }
  return data;
}

export async function shopifyAdminGraphQL(shop, accessToken, query, variables = {}) {
  const res = await fetch(`https://${shop}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    throw new Error(JSON.stringify(json.errors || json));
  }
  return json.data;
}

/**
 * Creates a pending Shopify Draft Order so inventory & order details are linked to the Solify session.
 */
export async function createShopifyDraftOrder({ shop, accessToken, items, note, tags }) {
  const lineItems = (items || []).map((it) => {
    if (it.variantId) {
      const gid = String(it.variantId).startsWith("gid://")
        ? String(it.variantId)
        : `gid://shopify/ProductVariant/${it.variantId}`;
      return { variantId: gid, quantity: Math.max(1, Number(it.quantity || 1)) };
    }
    return {
      title: String(it.title || "Store Item"),
      originalUnitPrice: String(Number(it.price || 0).toFixed(2)),
      quantity: Math.max(1, Number(it.quantity || 1)),
    };
  });

  const data = await shopifyAdminGraphQL(
    shop,
    accessToken,
    `
      mutation draftOrderCreate($input: DraftOrderInput!) {
        draftOrderCreate(input: $input) {
          draftOrder {
            id
            name
            totalPriceSet { shopMoney { amount currencyCode } }
          }
          userErrors { field message }
        }
      }
    `,
    {
      input: {
        lineItems,
        note: note || "Pending Solify Crypto Payment (Settles in Solana USDC)",
        tags: tags || ["solify-crypto", "solana-usdc"],
      },
    }
  );

  const errs = data?.draftOrderCreate?.userErrors || [];
  if (errs.length > 0) {
    throw new Error(errs.map((e) => e.message).join("; "));
  }
  return data.draftOrderCreate.draftOrder;
}

/**
 * Marks a Shopify Draft Order as PAID once Solify confirms settlement on Solana USDC.
 * Shopify automatically converts it into a real Paid Order and decrements inventory.
 */
export async function completeShopifyDraftOrderPaid({ shop, accessToken, draftOrderId }) {
  const data = await shopifyAdminGraphQL(
    shop,
    accessToken,
    `
      mutation draftOrderComplete($id: ID!, $paymentPending: Boolean) {
        draftOrderComplete(id: $id, paymentPending: $paymentPending) {
          draftOrder {
            id
            order { id name displayFinancialStatus }
          }
          userErrors { field message }
        }
      }
    `,
    { id: draftOrderId, paymentPending: false }
  );
  const errs = data?.draftOrderComplete?.userErrors || [];
  if (errs.length > 0) {
    throw new Error(errs.map((e) => e.message).join("; "));
  }
  return data.draftOrderComplete.draftOrder;
}

/**
 * Deletes an abandoned Shopify Draft Order if the 15-minute Solify session expires unpaid.
 */
export async function deleteShopifyDraftOrder({ shop, accessToken, draftOrderId }) {
  const data = await shopifyAdminGraphQL(
    shop,
    accessToken,
    `
      mutation draftOrderDelete($input: DraftOrderDeleteInput!) {
        draftOrderDelete(input: $input) {
          deletedId
          userErrors { field message }
        }
      }
    `,
    { input: { id: draftOrderId } }
  );
  return data?.draftOrderDelete?.deletedId || null;
}
