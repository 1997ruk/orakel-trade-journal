// Tells the administrator by e-mail about the payments that customers have just reported.
//
// The app calls it after each report, without saying which: it sends every payment that is
// waiting and was not announced yet, so that a missed call is made up for by the next one.
// Calling it for nothing sends nothing.
//
// Needs the RESEND_API_KEY secret. Until a domain is verified at Resend, its test sender only
// reaches the owner of the Resend account: that account must have the administrator's address.
import { createClient } from "npm:@supabase/supabase-js@2.101.1";

const SENDER = "Orakel Journal <onboarding@resend.dev>";
const ADMIN_PAGE = "https://orakel-trade-journal.lovable.app/admin?tab=payments";

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

interface Payment {
  id: string;
  user_id: string;
  operator: string;
  phone: string;
  reference: string;
  amount: number;
  currency: string;
  created_at: string;
}

const price = (p: Payment) => `${p.amount} ${p.currency === "USD" ? "$" : "FC"}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: HEADERS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
  const { data: caller } = await db.auth.getUser(token);
  if (!caller.user) return reply(401, { error: "not_signed_in" });

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) {
    console.error("RESEND_API_KEY is missing: the administrator is not told about payments");
    return reply(503, { error: "not_configured" });
  }

  // Taking the payments and marking them is one step: two calls never announce the same one
  const { data, error } = await db.from("payments")
    .update({ notified_at: new Date().toISOString() })
    .eq("status", "pending").is("notified_at", null)
    .select("id, user_id, operator, phone, reference, amount, currency, created_at");
  if (error) {
    console.error("Payments could not be read", error);
    return reply(500, { error: "database" });
  }
  const payments = data as Payment[];
  if (payments.length === 0) return reply(200, { sent: 0 });

  try {
    const { data: admin, error: adminError } = await db.from("admins").select("user_id").single();
    if (adminError) throw adminError;
    const emailOf = async (id: string) => (await db.auth.admin.getUserById(id)).data.user?.email;
    const to = await emailOf(admin.user_id);
    if (!to) throw new Error("The administrator has no e-mail address");

    const lines = await Promise.all(payments.map(async (p) => [
      `${price(p)} par ${p.operator}`,
      `Référence : ${p.reference}`,
      `Payé depuis : ${p.phone}`,
      `Client : ${await emailOf(p.user_id) ?? "inconnu"}`,
    ].join("\n")));

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: SENDER,
        to: [to],
        subject: payments.length === 1
          ? `Paiement à vérifier : ${price(payments[0])} (${payments[0].operator})`
          : `${payments.length} paiements à vérifier`,
        text: [
          payments.length === 1 ? "Un client annonce un paiement." : `${payments.length} paiements sont annoncés.`,
          ...lines,
          `Vérifiez que l'argent est bien arrivé sur votre téléphone, puis validez :\n${ADMIN_PAGE}`,
        ].join("\n\n"),
      }),
    });
    if (!response.ok) throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
    return reply(200, { sent: payments.length });
  } catch (err) {
    console.error("The administrator could not be told", err);
    // Announce them again next time
    await db.from("payments").update({ notified_at: null }).in("id", payments.map((p) => p.id));
    return reply(502, { error: "not_sent" });
  }
});
