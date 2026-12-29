// Talks to MaishaPay. Kept apart from the server so that it can be tested:
// src/services/maishapay.test.ts. Documentation: https://docs.maishapay.net

const HOST = "https://marchand.maishapay.online";

export const METHODS = ["MPESA", "AIRTEL", "ORANGE", "VISA", "MASTERCARD"] as const;
export type Method = (typeof METHODS)[number];
export const isCard = (method: Method) => method === "VISA" || method === "MASTERCARD";

export interface Keys {
  public: string;
  secret: string;
  /** Test keys: nothing is really paid. */
  test: boolean;
}

/** The keys decide of the mode, so that a test can never be taken for a real payment. */
export function readKeys(publicKey?: string, secretKey?: string): Keys | null {
  if (!publicKey || !secretKey) return null;
  const both = (prefix: string) => publicKey.startsWith(prefix) && secretKey.startsWith(prefix);
  if (both("MP-SB")) return { public: publicKey, secret: secretKey, test: true };
  if (both("MP-LIVE")) return { public: publicKey, secret: secretKey, test: false };
  throw new Error("The MaishaPay keys are not a pair of the same mode");
}

export interface Payment {
  id: string;
  method: Method;
  amount: number;
  currency: string;
}

export interface Customer {
  email: string;
  /** Mobile Money number, or the number of the card holder. */
  phone: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  city?: string;
}

/** MaishaPay refused the request: trying it again as it is would not help. */
export class Refused extends Error {}

const TIMEOUT_MS = 20_000;

async function call(keys: Keys, path: string, body: object, fetcher: typeof fetch) {
  const response = await fetcher(HOST + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ gatewayMode: keys.test ? 0 : 1, publicApiKey: keys.public, secretApiKey: keys.secret, ...body }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  if (response.status >= 400 && response.status < 500) throw new Refused(`MaishaPay answered ${response.status}: ${text.slice(0, 300)}`);
  if (!response.ok) throw new Error(`MaishaPay answered ${response.status}`);
  return JSON.parse(text);
}

/** The useful part of an answer: older addresses wrap it in "original". */
// deno-lint-ignore no-explicit-any
const dataOf = (answer: any) => answer?.data ?? answer?.original?.data ?? answer?.original ?? answer ?? {};

/** Asks for the payment. Returns the page where the card is entered, for a card. */
export async function startPayment(
  keys: Keys, payment: Payment, customer: Customer, callbackUrl: string, fetcher: typeof fetch = fetch,
): Promise<{ page?: string }> {
  const card = isCard(payment.method);
  const order = {
    amount: String(payment.amount), // 25 is 25 dollars, not 25 cents
    currency: payment.currency,
    customerEmailAdress: customer.email, // spelled this way by MaishaPay
  };
  const data = dataOf(await call(keys, card ? "/api/collect/v3/store/card" : "/api/collect/v2/store/mobileMoney", {
    transactionReference: payment.id,
    order: card
      ? {
        ...order,
        customerFirstname: customer.firstName,
        customerLastname: customer.lastName,
        customerAddress: customer.address,
        customerCity: customer.city,
        customerPhoneNumber: customer.phone,
      }
      : { ...order, customerFullName: customer.email },
    paymentChannel: card
      ? { channel: "CARD", provider: payment.method, callbackUrl }
      : { channel: "MOBILEMONEY", provider: payment.method, walletID: customer.phone, callbackUrl },
  }, fetcher));

  if (outcomeOf(data) === "failed") throw new Refused("MaishaPay declined the payment at once");
  if (!card) return {};
  // The customer is sent there: only to MaishaPay
  if (typeof data.paymentPage !== "string" || !data.paymentPage.startsWith(`${HOST}/`)) throw new Refused("MaishaPay gave no payment page");
  return { page: data.paymentPage };
}

export type Outcome = "paid" | "failed" | "pending";

/**
 * What became of a transaction. The "status" of an answer is not looked at: it says "success"
 * as soon as the request is well formed, even while nothing is paid. Anything unknown is pending.
 */
// deno-lint-ignore no-explicit-any
function outcomeOf(data: any): Outcome {
  const status = String(data.transactionStatus ?? data.transaction_status ?? data.payment_status ?? data.paymentStatus ?? "").toUpperCase();
  if (["SUCCESS", "SUCCESSFUL", "COMPLETED", "APPROVED"].includes(status)) return "paid";
  if (["FAILED", "DECLINED", "CANCELLED", "CANCELED", "EXPIRED", "REJECTED"].includes(status)) return "failed";
  return "pending";
}

/** Asks MaishaPay itself: what a callback says is never enough, anyone could send one. */
export async function checkPayment(keys: Keys, payment: Payment, fetcher: typeof fetch = fetch): Promise<Outcome> {
  const data = dataOf(await call(keys, "/api/transaction/rest/v2/check?useRef=1", { transactionId: payment.id }, fetcher));
  const outcome = outcomeOf(data);
  if (outcome !== "paid") return outcome;

  // It must be about this payment, and for the price that was asked
  const reference = data.originatingTransactionId ?? data.transactionReference ?? data.reference;
  const amount = data.order?.amount ?? data.amount;
  const currency = data.order?.currency ?? data.currency;
  if (reference !== undefined && String(reference) !== payment.id) throw new Error("MaishaPay answered about another payment");
  if (amount !== undefined && Number(amount) < payment.amount) throw new Error(`MaishaPay says ${amount} was paid instead of ${payment.amount}`);
  if (currency !== undefined && currency !== payment.currency) throw new Error(`MaishaPay says it was paid in ${currency}`);
  return "paid";
}

/** A Congolese number in international form, or null. */
export function normalizePhone(typed: unknown): string | null {
  const digits = String(typed ?? "").replace(/[\s.()-]/g, "").replace(/^(\+|00)/, "");
  const national = digits.startsWith("243") ? digits.slice(3) : digits.replace(/^0/, "");
  return /^[89]\d{8}$/.test(national) ? `+243${national}` : null;
}
