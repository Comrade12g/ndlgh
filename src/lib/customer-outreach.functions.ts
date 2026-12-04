import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customerOnlyIds, inactiveCustomers, type OutreachCustomer } from "./customer-outreach";

export const getInactiveImporters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const checks = await Promise.all(["admin", "customer_service"].map((_role) =>
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: _role as "admin" | "customer_service" }),
    ));
    if (!checks.some((r) => !r.error && r.data)) throw new Error("Customer service or admin access required");
    // The customer-role roster is private to admins under RLS. This narrow,
    // authorized roster lookup prevents staff accounts entering the audience.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles: { user_id: string; role: string }[] = [];
    for (let offset = 0; ; offset += 500) {
      const r = await supabaseAdmin.from("user_roles").select("user_id,role").order("id").range(offset, offset + 499);
      if (r.error) throw new Error(r.error.message);
      roles.push(...r.data ?? []);
      if ((r.data?.length ?? 0) < 500) break;
    }
    const customerIds = customerOnlyIds(roles);
    const profiles: OutreachCustomer[] = [];
    const packages: { customer_id: string | null; shipping_mark: string | null }[] = [];
    const reminders = new Map<string, string>();
    await Promise.all([
      (async () => {
        for (let offset = 0; ; offset += 500) {
          const r = await context.supabase.from("profiles").select("id,full_name,phone,shipping_mark,created_at").order("id").range(offset, offset + 499);
          if (r.error) throw new Error(r.error.message);
          for (const row of r.data ?? []) if (customerIds.has(row.id)) profiles.push({ ...row, last_reminder: null });
          if ((r.data?.length ?? 0) < 500) break;
        }
      })(),
      (async () => {
        for (let offset = 0; ; offset += 500) {
          const r = await context.supabase.from("packages").select("customer_id,shipping_mark").order("id").range(offset, offset + 499);
          if (r.error) throw new Error(r.error.message);
          packages.push(...r.data ?? []);
          if ((r.data?.length ?? 0) < 500) break;
        }
      })(),
      (async () => {
        for (let offset = 0; ; offset += 500) {
          const r = await context.supabase.from("customer_notifications").select("customer_id,created_at").eq("event_type", "first_shipment_reminder").eq("status", "sent").order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
          if (r.error) throw new Error(r.error.message);
          for (const row of r.data ?? []) if (row.customer_id && !reminders.has(row.customer_id)) reminders.set(row.customer_id, row.created_at);
          if ((r.data?.length ?? 0) < 500) break;
        }
      })(),
    ]);
    return inactiveCustomers(profiles, packages).map((c) => ({ ...c, last_reminder: reminders.get(c.id) ?? null })).sort((a, b) => a.shipping_mark.localeCompare(b.shipping_mark));
  });