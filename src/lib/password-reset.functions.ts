import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toE164Gh, phoneToSyntheticEmail } from "@/lib/phone";

const lookupSchema = z.object({ phone: z.string().trim().min(6).max(20) });

function resetCode(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 1000000).padStart(6, "0");
}

async function sha256(v: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Public endpoint: customer enters their phone; if a customer account exists,
 * a one-time 6-digit code is sent by SMS (BulkSMS). The password only
 * changes when the code is entered via confirmCustomerPasswordReset. The
 * response is identical for known and unknown numbers (no enumeration).
 * Limited to one reset per 10 minutes and 3 per day per customer.
 */
export const requestCustomerPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => lookupSchema.parse(input))
  .handler(async ({ data }) => {
    const e164 = toE164Gh(data.phone);
    if (!e164) throw new Error("Enter a valid phone number");
    const generic = { ok: true, phone: e164 };

    const key = process.env.BULKSMS_API_KEY;
    if (!key) return generic;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, shipping_mark")
      .eq("phone", e164)
      .maybeSingle();
    if (!prof) return generic;

    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(prof.id);
    if (authUser?.user?.email !== phoneToSyntheticEmail(e164)) return generic;

    const dayAgo = new Date(Date.now() - 86400000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from("customer_notifications")
      .select("created_at, status")
      .eq("customer_id", prof.id)
      .eq("event_type", "password_reset")
      .gte("created_at", dayAgo);
    // Only count attempts that actually delivered — a failed SMS (bad balance,
    // network blip) must not cost the customer their retry window.
    const list = (recent ?? []).filter((r) => r.status === "sent");
    if (list.length >= 3) return generic;
    if (list.some((r) => Date.now() - new Date(r.created_at).getTime() < 600000)) return generic;

    const code = resetCode();
    const local = "0" + e164.replace(/^\+233/, "");
    const msg = `NDL (Next Day Logistics) password reset code: ${code}\nEntry number: ${prof.shipping_mark ?? "-"}\nPhone: ${local}\nEnter this code on the reset page within 15 minutes. Your current password still works until you do.\n\n— NDL (Next Day Logistics)\nWhatsApp: 0500229352`;

    // The account password is NOT changed here: only someone who receives
    // this SMS can complete the reset with the code.
    const to = e164.replace(/\D/g, "");
    let smsCode = "1002";
    try {
      const body = new URLSearchParams({ key, to, msg, sender_id: process.env.BULKSMS_SENDER_ID || "NDL" });
      const res = await fetch("https://clientlogin.bulksmsgh.com/smsapi", { method: "POST", body });
      const m = (await res.text()).match(/\b(10\d\d)\b/);
      smsCode = m ? m[1] : "1002";
    } catch {
      smsCode = "1002";
    }
    const sent = smsCode === "1000" || smsCode === "1007";

    await supabaseAdmin.from("customer_notifications").insert({
      customer_id: prof.id,
      event_type: "password_reset",
      channel: "sms",
      phone: to,
      message: msg.replace(code, "••••••"),
      status: sent ? "sent" : `failed:${smsCode}`,
    });
    if (!sent) return generic;

    await supabaseAdmin.from("password_reset_codes").insert({
      user_id: prof.id,
      code_hash: await sha256(code),
      expires_at: new Date(Date.now() + 15 * 60000).toISOString(),
    });
    return generic;
  });

const confirmSchema = z.object({
  phone: z.string().trim().min(6).max(20),
  code: z.string().trim().regex(/^\d{6}$/),
  newPassword: z.string().min(6).max(72),
});

/** Public: complete a reset with the SMS code and choose a new password. */
export const confirmCustomerPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => confirmSchema.parse(input))
  .handler(async ({ data }) => {
    const fail = new Error("That code is wrong or has expired. Request a new one.");
    const e164 = toE164Gh(data.phone);
    if (!e164) throw fail;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin.from("profiles").select("id").eq("phone", e164).maybeSingle();
    if (!prof) throw fail;
    const { data: row } = await supabaseAdmin
      .from("password_reset_codes")
      .select("id, code_hash, expires_at, attempts")
      .eq("user_id", prof.id)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row || new Date(row.expires_at).getTime() < Date.now() || row.attempts >= 5) throw fail;
    if ((await sha256(data.code)) !== row.code_hash) {
      await supabaseAdmin.from("password_reset_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
      throw fail;
    }
    await supabaseAdmin.from("password_reset_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
    const { error } = await supabaseAdmin.auth.admin.updateUserById(prof.id, { password: data.newPassword });
    if (error) throw new Error("Couldn't update the password. Please try again.");
    await supabaseAdmin.from("profiles").update({ must_change_password: false }).eq("id", prof.id);
    return { ok: true };
  });
