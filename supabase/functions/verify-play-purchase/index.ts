// Opens the Premium access bought through Google Play in the Android app.
//
// The app only sends the token of the purchase. Google is asked whether it was paid, for which
// product and by whom: nothing the app says is trusted. Calling it again with the same purchase
// gives nothing more, so the app can safely retry.
//
// Needs the GOOGLE_PLAY_SERVICE_ACCOUNT secret: the JSON key of a service account allowed to
// manage orders in the Play Console. See android/README.md.
import { createClient } from "npm:@supabase/supabase-js@2.101.1";
import { checkPurchase, consumePurchase, signIn } from "./google.ts";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const session = req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
  const { data: caller } = await db.auth.getUser(session);
  if (!caller.user) return reply(401, { error: "not_signed_in" });

  const { purchaseToken } = await req.json().catch(() => ({}));
  if (typeof purchaseToken !== "string" || purchaseToken.length < 20 || purchaseToken.length > 1000) {
    return reply(400, { error: "invalid_purchase" });
  }

  const secret = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT");
  if (!secret) {
    console.error("GOOGLE_PLAY_SERVICE_ACCOUNT is missing: purchases cannot be verified");
    return reply(503, { error: "not_configured" });
  }

  try {
    const google = await signIn(JSON.parse(secret));
    const verdict = await checkPurchase(google, purchaseToken, caller.user.id);
    if (verdict.state === "refused") {
      console.error("Purchase refused", verdict.reason, caller.user.id);
      return reply(403, { error: verdict.reason });
    }
    if (verdict.state === "pending") return reply(202, { state: "pending" });

    // Open the access before closing the purchase: if closing fails, the next call does it
    const { data: expiresAt, error } = await db.rpc("record_play_purchase", {
      p_user_id: caller.user.id, p_reference: verdict.reference,
    });
    if (error) throw error;
    await consumePurchase(google, purchaseToken);
    return reply(200, { state: "paid", expires_at: expiresAt });
  } catch (err) {
    console.error("Purchase could not be verified", err);
    return reply(502, { error: "not_verified" });
  }
});
