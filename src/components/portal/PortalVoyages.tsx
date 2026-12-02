import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Ship, Download, Package, Receipt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { groupCargoByShipment } from "@/lib/container-billing";
import { downloadStoredInvoice } from "@/lib/invoice-download";
import { printReceipt } from "@/lib/print-receipt";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";

export function PortalVoyages() {
  const [downloading, setDownloading] = useState<string | null>(null);
  const { data, isPending, error } = useQuery({
    queryKey: ["portal-voyages"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in");
      const id = auth.user.id;
      const packages = [];
      for (let offset = 0; ; offset += 500) {
        const r = await supabase.from("packages").select("id,tracking_code,external_tracking,description,pieces,cbm,weight_kg,status").eq("customer_id", id).order("id").range(offset, offset + 499);
        if (r.error) throw r.error;
        packages.push(...r.data);
        if (r.data.length < 500) break;
      }
      const links = [];
      for (let offset = 0; ; offset += 500) {
        const r = await supabase.from("shipment_packages").select("package_id,shipment_id,packages!inner(customer_id)").eq("packages.customer_id", id).order("package_id").range(offset, offset + 499);
        if (r.error) throw r.error;
        links.push(...r.data);
        if (r.data.length < 500) break;
      }
      const shipmentIds = [...new Set(links.map((l) => l.shipment_id))];
      const [s, i, p, profile] = await Promise.all([
        shipmentIds.length ? supabase.from("shipments").select("id,code,container_no,vessel_or_flight,bol_no,port_of_loading,port_of_discharge,origin_warehouse,destination_warehouse,etd,eta,status,current_milestone").in("id", shipmentIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
        supabase.from("invoices").select("id,number,shipment_id,total,amount_paid,status,currency,due_date").eq("customer_id", id).eq("is_consolidated", false).not("status", "in", "(draft,void)").order("issue_date", { ascending: false }),
        supabase.from("payments").select("id,invoice_id,amount,currency,method,reference,received_at").eq("customer_id", id).order("received_at", { ascending: false }),
        supabase.from("profiles").select("full_name,shipping_mark").eq("id", id).single(),
      ]);
      for (const r of [s, i, p, profile]) if (r.error) throw r.error;
      return { packages, links, shipments: s.data ?? [], invoices: i.data ?? [], payments: p.data ?? [], profile: profile.data };
    },
  });
  async function download(id: string) {
    setDownloading(id);
    try { await downloadStoredInvoice(id); } catch (e) { toast.error(getErrorMessage(e)); }
    finally { setDownloading(null); }
  }
  const grouped = groupCargoByShipment(data?.packages ?? [], data?.links ?? []);
  const steps = ["Loaded", "At sea", "Arrived", "Clearing", "Ready", "Completed"];
  return <section className="mt-8" aria-label="Your containers">
    <div className="mb-4 flex items-center gap-2"><Ship className="h-5 w-5 text-brand-orange" /><h2 className="font-display text-xl font-bold text-brand-navy">Your containers & cargo</h2></div>
    {isPending ? <p className="text-sm text-muted-foreground">Loading cargo…</p> : error ? <p className="text-sm text-destructive">{getErrorMessage(error)}</p> : <>
      {!data?.packages.length && <p className="text-sm text-muted-foreground">No cargo received yet.</p>}
      <div className="grid gap-4">
      {data?.shipments.map((s) => {
        const cargo = grouped.get(s.id) ?? [];
        const invoices = data.invoices.filter((i) => i.shipment_id === s.id);
        const stage = ({ planning: 0, loading: 0, departed: 1, in_transit: 1, arrived: 2, clearing: 3, cleared: 4, closed: 5, cancelled: -1 } as Record<string, number>)[s.status] ?? 0;
        return <Card key={s.id} className="min-w-0 rounded-lg p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="text-xs text-muted-foreground">{s.code}</div><h3 className="break-words font-mono text-lg font-bold text-brand-navy">{s.container_no || s.code}</h3><p className="mt-1 text-sm">{s.port_of_loading || s.origin_warehouse || "—"} → {s.port_of_discharge || s.destination_warehouse || "—"}</p></div><StatusBadge tone={statusTone(s.status)}>{s.status.replace(/_/g, " ")}</StatusBadge></div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4"><span>Vessel: {s.vessel_or_flight || "—"}</span><span>B/L: {s.bol_no || "—"}</span><span>ETD: {s.etd || "—"}</span><span>ETA: {s.eta || "—"}</span></div>
          {stage >= 0 && <ol className="my-5 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Voyage progress">{steps.map((step, idx) => <li key={step} className={`border-t-4 pt-2 text-xs ${idx <= stage ? "border-brand-orange text-brand-navy" : "border-border text-muted-foreground"}`}>{step}</li>)}</ol>}
          <div className="flex flex-wrap gap-4 text-sm font-semibold"><span>{cargo.length} parcels</span><span>{cargo.reduce((n, p) => n + p.pieces, 0)} pieces</span><span>{cargo.reduce((n, p) => n + Number(p.cbm), 0).toFixed(3)} CBM</span></div>
          <details className="mt-3 border-t pt-3"><summary className="cursor-pointer text-sm font-semibold text-brand-sky">Cargo breakdown</summary><div className="mt-2 max-h-72 overflow-auto"><table className="w-full text-left text-xs"><thead><tr className="text-muted-foreground"><th className="py-2">Supplier tracking</th><th>Description</th><th className="text-right">Pcs</th><th className="text-right">CBM</th></tr></thead><tbody>{cargo.map((p) => <tr key={p.id} className="border-t"><td className="py-2 pr-3 font-mono">{p.external_tracking || p.tracking_code}</td><td className="pr-3">{p.description || "—"}</td><td className="text-right">{p.pieces}</td><td className="text-right">{Number(p.cbm).toFixed(3)}</td></tr>)}</tbody></table></div></details>
          <div className="mt-3 border-t pt-3">{!invoices.length ? <span className="text-sm text-muted-foreground">Invoice not yet issued</span> : invoices.map((i) => <div key={i.id} className="py-2"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="font-mono text-sm font-semibold">{i.number}</div><div className="text-xs text-muted-foreground">USD {Number(i.total).toFixed(2)} · Balance USD {Math.max(0, Number(i.total) - Number(i.amount_paid)).toFixed(2)}{i.due_date ? ` · Due ${i.due_date}` : ""}</div></div><div className="flex items-center gap-2"><StatusBadge tone={statusTone(i.status)}>{i.status}</StatusBadge><Button size="icon" variant="outline" title="Download invoice PDF" aria-label={`Download ${i.number}`} disabled={downloading === i.id} onClick={() => download(i.id)}><Download className="h-4 w-4" /></Button></div></div>
            {data.payments.filter((p) => p.invoice_id === i.id).map((p) => <div key={p.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs"><span>{new Date(p.received_at).toLocaleDateString()} · Received {p.currency} {Number(p.amount).toFixed(2)}</span><Button size="sm" variant="ghost" onClick={() => printReceipt({ receiptNo: `RCT-${p.id.slice(0, 8).toUpperCase()}`, date: new Date(p.received_at).toLocaleString(), customerName: data.profile?.full_name ?? "Customer", mark: data.profile?.shipping_mark ?? null, method: p.method, reference: p.reference, lines: [{ invoice: i.number, amount: Number(p.amount), currency: p.currency }] })}><Receipt className="mr-2 h-4 w-4" />Receipt</Button></div>)}
          </div>)}</div>
        </Card>;
      })}
      </div>
      {["unassigned", "review"].map((key) => {
        const cargo = grouped.get(key) ?? [];
        return cargo.length ? <div key={key} className="mt-5 border-t pt-4"><h3 className="flex items-center gap-2 text-sm font-bold text-brand-navy"><Package className="h-4 w-4" />{key === "review" ? "Cargo assignment under review" : "Warehouse cargo — not assigned to a container"} ({cargo.length})</h3><div className="mt-2 flex flex-wrap gap-2">{cargo.map((p) => <span key={p.id} className="rounded border px-2 py-1 text-xs">{p.external_tracking || p.tracking_code} · {Number(p.cbm).toFixed(3)} CBM</span>)}</div></div> : null;
      })}
    </>}
  </section>;
}