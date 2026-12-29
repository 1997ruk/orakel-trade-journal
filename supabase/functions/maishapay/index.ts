// Premium access paid online on the site, by Mobile Money or card, through MaishaPay.
//
// The app calls it to know whether paying online is offered ("options"), to start a payment
// ("start") and to follow it ("check"). MaishaPay calls it back at /maishapay/<id of the payment>
// once the customer has answered. In every case MaishaPay is asked again before the access opens.
//
// Needs two secrets, MAISHAPAY_PUBLIC_KEY and MAISHAPAY_SECRET_KEY. With test keys (MP-SB...),
// only the administrator can pay, and no access is opened. With live keys, everyone can. Without
// keys, nothing is offered. See docs/paiement-maishapay.md.
import { createClient } from "npm:@supabase/supabase-js@2.101.1";
import { checkPayment, isCard, METHODS, normalizePhone, readKeys, Refused, startPayment, type Keys, type Method } from "./api.ts";

const SITE = "https://orakel-trade-journal.vercel.app";
const MAX_ATTEMPTS = 6; // for one account in 15 minutes
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

interface Attempt {
  id: string;
  user_id: string;
  method: Method;
  amount: number;
  currency: string;
  test: boolean;
  status: "pending" | "paid" | "failed";
  checked_at: string | null;
}

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const currentKeys = () => {
  try {
    return readKeys(Deno.env.get("MAISHAPAY_PUBLIC_KEY"), Deno.env.get("MAISHAPAY_SECRET_KEY"));
  } catch (err) {
    console.error("Paying online is off", err);
    return null;
  }
};

/** Asks MaishaPay what became of an attempt, and records it. */
async function settle(keys: Keys, attempt: Attempt, told = false): Promise<Attempt["status"]> {
  if (attempt.status === "paid" || attempt.test !== keys.test) return attempt.status;
  // The app asks often. When MaishaPay tells of a change, always look.
  if (!told && attempt.checked_at && Date.now() - Date.parse(attempt.checked_at) < 2000) return attempt.status;
  await db.from("online_payments").update({ checked_at: new Date().toISOString() }).eq("id", attempt.id);

  const outcome = await checkPayment(keys, attempt);
  if (outcome === "paid") {
    const { error } = await db.rpc("complete_online_payment", { p_id: attempt.id });
    if (error) throw error;
  } else if (outcome === "failed") {
    await db.from("online_payments").update({ status: "failed" }).eq("id", attempt.id).eq("status", "pending");
  }
  // Refused earlier, and still not paid: nothing new
  return outcome === "pending" ? attempt.status : outcome;
}

async function findAttempt(id: string): Promise<Attempt | null> {
  const { data, error } = await db.from("online_payments").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/** MaishaPay tells that something happened. For a card, it is the customer's browser coming back. */
async function onCallback(req: Request, id: string, keys: Keys | null) {
  const attempt = await findAttempt(id);
  if (attempt && keys) await settle(keys, attempt, true).catch((err) => console.error("Callback not settled", id, err));
  if (req.method === "GET") {
    return new Response(null, { status: 302, headers: { Location: `${SITE}/dashboard${attempt ? `?paiement=${id}` : ""}` } });
  }
  return reply(200, { received: true });
}

async function onStart(keys: Keys, user: { id: string; email?: string }, body: Record<string, unknown>) {
  const method = METHODS.find((m) => m === body.method);
  if (!method) return reply(400, { error: "unknown_method" });
  const phone = normalizePhone(body.phone);
  if (!phone) return reply(400, { error: "invalid_phone" });
  const text = (key: string) => String(body[key] ?? "").trim().slice(0, 100);
  const holder = { firstName: text("firstName"), lastName: text("lastName"), address: text("address"), city: text("city") };
  if (isCard(method) && Object.values(holder).some((value) => value.length < 2)) return reply(400, { error: "missing_details" });

  const { count, error: countError } = await db.from("online_payments").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).gt("created_at", new Date(Date.now() - 15 * 60_000).toISOString());
  if (countError) throw countError;
  if ((count ?? 0) >= MAX_ATTEMPTS) return reply(429, { error: "too_many_attempts" });

  // The price is read here: the app has no say in it
  const { data: price, error: priceError } = await db.from("billing_settings").select("price, currency, days").single();
  if (priceError) throw priceError;
  if (isCard(method) && price.currency !== "USD") return reply(400, { error: "unknown_method" });

  const { data: attempt, error } = await db.from("online_payments").insert({
    user_id: user.id, method, phone: isCard(method) ? "" : phone, test: keys.test,
    amount: price.price, currency: price.currency, days: price.days,
  }).select().single();
  if (error) throw error;

  try {
    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/maishapay/${attempt.id}`;
    const { page } = await startPayment(keys, attempt, { email: user.email ?? "", phone, ...holder }, callbackUrl);
    return reply(200, { id: attempt.id, page });
  } catch (err) {
    console.error("Payment not started", attempt.id, err);
    // No answer: the customer may have received the request all the same, so keep following it
    if (!(err instanceof Refused) && !isCard(method)) return reply(200, { id: attempt.id });
    await db.from("online_payments").update({ status: "failed" }).eq("id", attempt.id);
    return reply(502, { error: "not_started" });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });
  try {
    const keys = currentKeys();
    // MaishaPay adds "/?status=..." after the address it was given
    const id = new URL(req.url).pathname.split("/").filter(Boolean).find((part) => UUID.test(part));
    if (id) return await onCallback(req, id, keys);
    if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

    const session = req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
    const { data: { user } } = await db.auth.getUser(session);
    if (!user) return reply(401, { error: "not_signed_in" });

    // A test is for the administrator alone: customers see nothing of it
    let offered = keys;
    if (keys?.test) {
      const { data: admin } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!admin) offered = null;
    }
    const body = await req.json().catch(() => ({}));

    if (body.action === "options") {
      return reply(200, { mode: offered ? (offered.test ? "test" : "live") : "off" });
    }
    if (body.action === "check") {
      const attempt = UUID.test(String(body.id)) ? await findAttempt(body.id) : null;
      if (attempt?.user_id !== user.id) return reply(404, { error: "unknown_payment" });
      const status = keys
        ? await settle(keys, attempt).catch((err) => { console.error("Payment not checked", attempt.id, err); return attempt.status; })
        : attempt.status;
      return reply(200, { status, test: attempt.test });
    }
    if (!offered) return reply(403, { error: "not_offered" });
    if (body.action === "start") return await onStart(offered, user, body);
    return reply(400, { error: "unknown_action" });
  } catch (err) {
    console.error("Request failed", err);
    return reply(500, { error: "server" });
  }
});
