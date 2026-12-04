export type OutreachCustomer = {
  id: string;
  full_name: string | null;
  shipping_mark: string;
  phone: string | null;
  created_at: string;
  last_reminder: string | null;
};

export const REMINDER_TEMPLATE = "Hi {name}, your NDL shipping code {mark} is ready. Planning your first shipment from China? Contact us for your warehouse address and shipping support: 0500229352. www.ndlgh.com";

export function customerOnlyIds(roles: { user_id: string; role: string }[]) {
  const customers = new Set(roles.filter((r) => r.role === "customer").map((r) => r.user_id));
  for (const r of roles) if (r.role !== "customer") customers.delete(r.user_id);
  return customers;
}

export function outreachPhone(raw: string | null): string | null {
  let digits = (raw ?? "").replace(/[\s()+.-]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0\d{9}$/.test(digits)) digits = `233${digits.slice(1)}`;
  else if (/^\d{9}$/.test(digits)) digits = `233${digits}`;
  if (/^233\d{9}$/.test(digits)) return digits;
  return /^[1-9]\d{10,14}$/.test(digits) && !digits.startsWith("233") ? digits : null;
}

export function reminderMessage(template: string, customer: OutreachCustomer): string {
  return template.replaceAll("{name}", customer.full_name?.trim() || "there").replaceAll("{mark}", customer.shipping_mark);
}

export function inactiveCustomers(customers: OutreachCustomer[], packages: { customer_id: string | null; shipping_mark: string | null }[]) {
  const ids = new Set(packages.map((p) => p.customer_id));
  const marks = new Set(packages.map((p) => p.shipping_mark?.trim().toUpperCase()));
  return customers.filter((c) => /^ND\d{4}$/.test(c.shipping_mark) && !ids.has(c.id) && !marks.has(c.shipping_mark));
}

export function uniqueRecipients(customers: OutreachCustomer[]) {
  const phones = new Set<string>();
  return customers.filter((c) => {
    const phone = outreachPhone(c.phone);
    if (!phone || phones.has(phone)) return false;
    phones.add(phone);
    return true;
  });
}

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function outreachCsv(customers: OutreachCustomer[], template: string) {
  return "\uFEFF" + [
    ["Name", "Entry code", "Phone", "WhatsApp link", "Reminder message", "Registered", "Last SMS reminder"],
    ...customers.map((c) => {
      const phone = outreachPhone(c.phone);
      const message = reminderMessage(template, c);
      return [c.full_name ?? "", c.shipping_mark, phone ?? c.phone ?? "", phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : "", message, c.created_at, c.last_reminder ?? ""];
    }),
  ].map((row) => row.map(csvCell).join(",")).join("\r\n");
}