// Asks Google whether a purchase is real. Kept apart from the server so that it can be tested:
// src/services/playPurchase.test.ts.

const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";
const PACKAGE = "com.orakeltradingacademy.journal";

/** The product created in the Play Console. Also written in src/services/playBilling.ts. */
export const PRODUCT = "acces_premium";

export interface ServiceAccount {
  client_email: string;
  private_key: string;
}

export type Verdict =
  | { state: "paid"; reference: string }
  /** Paid in cash or by transfer: Google confirms it later. */
  | { state: "pending" }
  | { state: "refused"; reason: string };

const base64url = (data: string | ArrayBuffer) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Signs in to Google as the service account of the Play Console. */
export async function signIn(account: ServiceAccount, fetcher: typeof fetch = fetch): Promise<string> {
  const der = atob(account.private_key.replace(/-----[^-]+-----|\s/g, ""));
  const key = await crypto.subtle.importKey(
    "pkcs8", Uint8Array.from(der, (c) => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const unsigned = [
    { alg: "RS256", typ: "JWT" },
    {
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 600,
    },
  ].map((part) => base64url(JSON.stringify(part))).join(".");
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));

  const response = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  if (!response.ok) throw new Error(`Google refused the service account: ${response.status}`);
  return (await response.json()).access_token;
}

/** What Google says of this purchase, made by this user. */
export async function checkPurchase(
  accessToken: string, purchaseToken: string, userId: string, fetcher: typeof fetch = fetch,
): Promise<Verdict> {
  const response = await fetcher(`${API}/${PACKAGE}/purchases/productsv2/tokens/${encodeURIComponent(purchaseToken)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if ([400, 404, 410].includes(response.status)) return { state: "refused", reason: "unknown_purchase" };
  if (!response.ok) throw new Error(`Google answered ${response.status}`);
  const purchase = await response.json();

  // The app writes who buys into the purchase: someone else's cannot be used
  if (purchase.obfuscatedExternalAccountId !== userId) return { state: "refused", reason: "other_account" };
  const items = purchase.productLineItem ?? [];
  if (items.length !== 1 || items[0].productId !== PRODUCT) return { state: "refused", reason: "other_product" };

  const state = purchase.purchaseStateContext?.purchaseState;
  if (state === "PENDING") return { state: "pending" };
  if (state !== "PURCHASED") return { state: "refused", reason: "not_paid" };
  return { state: "paid", reference: purchase.orderId || `sans-commande-${purchaseToken.slice(-24)}` };
}

/** Closes the purchase. Google refunds it after three days otherwise, and it could not be bought again. */
export async function consumePurchase(accessToken: string, purchaseToken: string, fetcher: typeof fetch = fetch) {
  const response = await fetcher(
    `${API}/${PACKAGE}/purchases/products/${PRODUCT}/tokens/${encodeURIComponent(purchaseToken)}:consume`,
    { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) throw new Error(`Google did not close the purchase: ${response.status}`);
}
