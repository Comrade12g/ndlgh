import { supabase } from "@/integrations/supabase/client";
import { downloadInvoicePdf } from "./invoicePdf";

/** Uses the caller's RLS access; customers can only fetch issued own invoices. */
export async function downloadStoredInvoice(id: string) {
  const { data: i, error } = await supabase.from("invoices").select("*, profiles(full_name, phone, shipping_mark), shipments(code,container_no,seal_no,vessel_or_flight,bol_no,port_of_loading,port_of_discharge,etd,eta)").eq("id", id).single();
  if (error) throw error;
  const [lines, payments] = await Promise.all([
    supabase.from("invoice_items").select("*, packages(tracking_code,external_tracking,description,weight_kg,cbm,pieces,notes)").eq("invoice_id", id),
    supabase.from("payments").select("*").eq("invoice_id", id).order("received_at"),
  ]);
  if (lines.error) throw lines.error;
  if (payments.error) throw payments.error;
  return downloadInvoicePdf({
    number: i.number, currency: i.currency, subtotal: Number(i.subtotal), tax: Number(i.tax), total: Number(i.total), amountPaid: Number(i.amount_paid), status: i.status, issueDate: i.issue_date, dueDate: i.due_date, notes: i.notes,
    voyage: i.shipments,
    customer: { fullName: i.profiles?.full_name ?? null, phone: i.profiles?.phone ?? null, shippingMark: i.profiles?.shipping_mark ?? null },
    items: (lines.data ?? []).map((l) => ({ description: l.description, qty: Number(l.qty), unitPrice: Number(l.unit_price), amount: Number(l.amount), unit: l.unit, package: l.packages ? { trackingCode: l.packages.tracking_code, externalTracking: l.packages.external_tracking, description: l.packages.description, weightKg: l.packages.weight_kg, cbm: l.packages.cbm, pieces: l.packages.pieces, notes: l.packages.notes } : null })),
    payments: (payments.data ?? []).map((p) => ({ date: new Date(p.received_at).toLocaleDateString(), method: p.method, amount: Number(p.amount), reference: p.reference })),
  });
}