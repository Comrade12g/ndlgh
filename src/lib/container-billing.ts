export type CargoInvoice = { id: string; shipment_id: string | null; status: string; total: number; amount_paid: number; is_consolidated?: boolean };
export function isIssuedInvoice(invoice: { status: string; is_consolidated?: boolean }) {
  return !invoice.is_consolidated && !["draft", "void"].includes(invoice.status);
}
export function canReleaseCargo(packageId: string, shipmentId: string, invoices: CargoInvoice[], items: { package_id: string | null; invoice_id: string }[], links: { package_id: string; shipment_id: string }[]) {
  const assignments = links.filter((l) => l.package_id === packageId);
  if (assignments.length !== 1 || assignments[0]?.shipment_id !== shipmentId) return false;
  return items.some((item) => item.package_id === packageId && invoices.some((i) => i.id === item.invoice_id && i.shipment_id === shipmentId && !i.is_consolidated && i.status === "paid" && Number(i.amount_paid) >= Number(i.total)));
}
export function groupCargoByShipment<T extends { id: string }>(packages: T[], links: { package_id: string; shipment_id: string }[]) {
  const result = new Map<string, T[]>();
  for (const p of packages) {
    const assignments = links.filter((l) => l.package_id === p.id);
    const key = assignments.length === 1 ? assignments[0]?.shipment_id ?? "unassigned" : assignments.length > 1 ? "review" : "unassigned";
    result.set(key, [...(result.get(key) ?? []), p]);
  }
  return result;
}