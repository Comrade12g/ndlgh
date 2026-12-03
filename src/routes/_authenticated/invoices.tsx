import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, EmptyState, StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { openWhatsApp, waTemplates, copyToClipboard } from "@/lib/whatsapp";
import { notifyCustomer } from "@/lib/notifications";
import { downloadStoredInvoice } from "@/lib/invoice-download";
import { printReceipt } from "@/lib/print-receipt";
import { ghsToUsd } from "@/lib/fx";
import { PaidCurrencyFields, type PaidCurrency } from "@/components/payments/PaidCurrencyFields";
import { Plus, Trash2, Search, Receipt, MessageCircle, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";


export const Route = createFileRoute("/_authenticated/invoices")({
  head: () => ({ meta: [{ title: "Container invoices | NDL Ops" }, { name: "description", content: "Review and issue container-specific NDL freight invoices in USD." }, { property: "og:title", content: "Container invoices | NDL Ops" }, { property: "og:description", content: "Review and issue NDL container invoices." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: InvoicesPage,
});

type InvoiceStatus = "draft" | "sent" | "partial" | "paid" | "void" | "overdue";
type PaymentMethod = "cash" | "bank" | "mobile_money" | "card" | "paystack" | "other";

function InvoicesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [newOpen, setNewOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["invoices", search, statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("invoices")
        .select(
          "id, number, currency, subtotal, total, amount_paid, status, issue_date, due_date, customer_id, shipment_id, billing_review_reason, shipments(code,container_no)",
        )
        .eq("is_consolidated", false)
        .order("issue_date", { ascending: false })
        .limit(200);
      if (statusFilter !== "all") q = q.eq("status", statusFilter as InvoiceStatus);
      const { data, error } = await q;
      if (error) throw error;
      const rows = data ?? [];

      const customerIds = Array.from(
        new Set(rows.map((r) => r.customer_id).filter((v): v is string => !!v)),
      );
      const { data: profiles } = customerIds.length
        ? await supabase
            .from("profiles")
            .select("id, full_name, phone, shipping_mark")
            .in("id", customerIds)
        : {
            data: [] as {
              id: string;
              full_name: string | null;
              phone: string | null;
              shipping_mark: string;
            }[],
          };
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      let withCustomer = rows.map((r) => ({
        ...r,
        customer: r.customer_id ? byId.get(r.customer_id) : undefined,
      }));

      if (search) {
        const s = search.toLowerCase();
        withCustomer = withCustomer.filter(
          (r) =>
            r.number.toLowerCase().includes(s) ||
            r.shipments?.container_no?.toLowerCase().includes(s) ||
            r.shipments?.code.toLowerCase().includes(s) ||
            r.customer?.full_name?.toLowerCase().includes(s) ||
            r.customer?.shipping_mark?.toLowerCase().includes(s),
        );
      }
      return withCustomer;
    },
  });

  const totals = useMemo(() => {
    const byCurrency: Record<string, { total: number; outstanding: number }> = {};
    for (const inv of invoices ?? []) {
      const cur = byCurrency[inv.currency] ?? { total: 0, outstanding: 0 };
      if (["draft", "void"].includes(inv.status)) continue;
      cur.total += Number(inv.total);
      cur.outstanding += Number(inv.total) - Number(inv.amount_paid);
      byCurrency[inv.currency] = cur;
    }
    return byCurrency;
  }, [invoices]);

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        description="USD freight invoices by container"
        actions={
          <Dialog open={newOpen} onOpenChange={setNewOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand-orange hover:bg-brand-orange/90">
                <Plus className="mr-2 h-4 w-4" /> New invoice
              </Button>
            </DialogTrigger>
            <NewInvoiceDialog
              onDone={(id) => {
                setNewOpen(false);
                qc.invalidateQueries({ queryKey: ["invoices"] });
                setDetailId(id);
              }}
            />
          </Dialog>
        }
      />

      {Object.keys(totals).length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {Object.entries(totals).map(([cur, t]) => (
            <Card key={cur} className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                Outstanding ({cur})
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-brand-navy">
                {cur} {t.outstanding.toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                of {cur} {t.total.toFixed(2)} billed
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, customer, or mark…"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="void">Void</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !invoices?.length ? (
          <EmptyState
            title="No invoices yet"
            description="Issue your first invoice once a shipment or delivery is ready to bill."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Number</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Container</th>
                  <th className="px-4 py-3 text-left">Issued</th>
                  <th className="px-4 py-3 text-left">Due</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const c = inv.customer;
                  return (
                    <tr
                      key={inv.id}
                      className="cursor-pointer border-t hover:bg-muted/30"
                      onClick={() => setDetailId(inv.id)}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-brand-navy">
                        {inv.number}
                        {inv.billing_review_reason && <div className="mt-1 font-sans text-xs text-destructive">Review assignment</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-navy">{c?.full_name ?? "—"}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {c?.shipping_mark ?? ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{inv.shipments?.container_no || inv.shipments?.code || "Unassigned"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{inv.status === "draft" ? "Not issued" : inv.issue_date}</td>
                      <td className="px-4 py-3 text-muted-foreground">{inv.due_date ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {inv.currency} {Number(inv.total).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {inv.currency} {Number(inv.amount_paid).toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={statusTone(inv.status)}>{inv.status}</StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={!!detailId} onOpenChange={(o) => !o && setDetailId(null)}>
        {detailId && (
          <InvoiceDetailDialog
            id={detailId}
            onChanged={() => qc.invalidateQueries({ queryKey: ["invoices"] })}
          />
        )}
      </Dialog>
    </div>
  );
}

type LineItem = { description: string; qty: number; unit_price: number };

function NewInvoiceDialog({ onDone }: { onDone: (id: string) => void }) {
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const currency = "USD";
  const [shipmentId, setShipmentId] = useState("none");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ description: "", qty: 1, unit_price: 0 }]);

  const { data: customers } = useQuery({
    queryKey: ["profiles-search", customerSearch],
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("id, full_name, phone, shipping_mark")
        .order("created_at", { ascending: false })
        .limit(50);
      if (customerSearch)
        q = q.or(
          `full_name.ilike.%${customerSearch}%,shipping_mark.ilike.%${customerSearch}%,phone.ilike.%${customerSearch}%`,
        );
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: shipmentOptions } = useQuery({ queryKey: ["invoice-shipment-options"], queryFn: async () => {
    const { data, error } = await supabase.from("shipments").select("id,code,container_no").neq("status", "cancelled").order("created_at", { ascending: false });
    if (error) throw error; return data ?? [];
  } });
  const subtotal = items.reduce((s, i) => s + i.qty * i.unit_price, 0);

  const mut = useMutation({
    mutationFn: async () => {
      if (!customerId) throw new Error("Select a customer");
      const validItems = items.filter((i) => i.description.trim());
      if (!validItems.length) throw new Error("Add at least one line item");

      const { data: id, error } = await supabase.rpc("create_manual_invoice_draft", { _customer_id: customerId, _lines: validItems, ...(shipmentId !== "none" ? { _shipment_id: shipmentId } : {}), ...(dueDate ? { _due_date: dueDate } : {}), ...(notes ? { _notes: notes } : {}) });
      if (error) throw error;
      if (!id) throw new Error("Invoice not created");
      return { id };

    },
    onSuccess: (inv) => { toast.success("Draft created — review before issuing"); onDone(inv.id); },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  function updateItem(idx: number, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-brand-orange" /> New invoice
        </DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="grid gap-4"
      >
        <div className="grid gap-2">
          <Label>Customer</Label>
          <Input
            placeholder="Search by name, shipping mark, or phone…"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
          />
          <Select value={customerId} onValueChange={setCustomerId}>
            <SelectTrigger>
              <SelectValue placeholder="Select customer…" />
            </SelectTrigger>
            <SelectContent>
              {customers?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.full_name ?? "Unnamed"} — {c.shipping_mark} {c.phone ? `(${c.phone})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2"><Label>Container / shipment</Label><Select value={shipmentId} onValueChange={setShipmentId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Non-cargo invoice</SelectItem>{shipmentOptions?.map((s) => <SelectItem key={s.id} value={s.id}>{s.container_no || s.code}</SelectItem>)}</SelectContent></Select></div>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label>Currency</Label>
            <Select value={currency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">USD</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Due date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <Label>Line items</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setItems((p) => [...p, { description: "", qty: 1, unit_price: 0 }])}
            >
              <Plus className="mr-1 h-3 w-3" /> Add item
            </Button>
          </div>
          <div className="grid gap-2">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <Input
                  className="col-span-6"
                  placeholder="Description (e.g. Freight — 2.5 CBM sea)"
                  value={item.description}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Qty"
                  value={item.qty}
                  onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                />
                <Input
                  className="col-span-3"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit price"
                  value={item.unit_price}
                  onChange={(e) => updateItem(idx, { unit_price: Number(e.target.value) })}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="col-span-1"
                  disabled={items.length === 1}
                  onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md bg-muted p-3 text-right text-sm">
          Total:{" "}
          <span className="font-display text-lg font-extrabold text-brand-navy">
            {currency} {subtotal.toFixed(2)}
          </span>
        </div>

        <div className="grid gap-2">
          <Label>Notes</Label>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Creating…" : "Create draft"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function InvoiceDetailDialog({ id, onChanged }: { id: string; onChanged: () => void }) {
  const qc = useQueryClient();
  const [payOpen, setPayOpen] = useState(false);
  const [draftDirty, setDraftDirty] = useState(false);

  const { data: invoice, isLoading } = useQuery({
    queryKey: ["invoice-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select(
          "id, number, currency, subtotal, tax, total, amount_paid, status, issue_date, due_date, notes, customer_id, shipment_id, billing_review_reason, shipments(code,container_no,seal_no,vessel_or_flight,bol_no,port_of_loading,port_of_discharge,etd,eta)",
        )
        .eq("id", id)
        .single();
      if (error) throw error;
      const { data: customer } = data.customer_id
        ? await supabase
            .from("profiles")
            .select("full_name, phone, shipping_mark")
            .eq("id", data.customer_id)
            .maybeSingle()
        : {
            data: null as null | {
              full_name: string | null;
              phone: string | null;
              shipping_mark: string;
            },
          };
      return { ...data, customer };
    },
  });

  const { data: items } = useQuery({
    queryKey: ["invoice-items", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoice_items")
        .select(
          "id, description, qty, unit_price, amount, package_id, packages(tracking_code, external_tracking, description, weight_kg, cbm, pieces, notes)",
        )
        .eq("invoice_id", id);
      if (error) throw error;
      return data ?? [];
    },
  });


  const { data: payments } = useQuery({
    queryKey: ["invoice-payments", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, amount, currency, method, reference, received_at")
        .eq("invoice_id", id)
        .order("received_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const setStatus = useMutation({
    mutationFn: async (status: InvoiceStatus) => {
      const patch =
        status === "sent"
          ? { status, issue_date: new Date().toISOString().slice(0, 10) }
          : { status };
      const { error } = await supabase.from("invoices").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Status updated");
      qc.invalidateQueries({ queryKey: ["invoice-detail", id] });
      onChanged();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  async function handleDownloadPdf() {
    try { await downloadStoredInvoice(id); toast.success("PDF downloaded"); }
    catch (e) { toast.error(getErrorMessage(e)); }
  }

  if (isLoading || !invoice) {
    return (
      <DialogContent className="max-w-2xl">
        <div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>
      </DialogContent>
    );
  }

  const outstanding = Number(invoice.total) - Number(invoice.amount_paid);

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle className="flex items-center justify-between gap-2 pr-6">
          <span className="font-mono">{invoice.number}</span>
          <StatusBadge tone={statusTone(invoice.status)}>{invoice.status}</StatusBadge>
        </DialogTitle>
      </DialogHeader>

      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Customer</div>
            <div className="font-semibold text-brand-navy">
              {invoice.customer?.full_name ?? "—"}
            </div>
            <div className="font-mono text-xs text-muted-foreground">
              {invoice.customer?.shipping_mark}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Dates</div>
            <div>{invoice.status === "draft" ? "Not issued" : `Issued ${invoice.issue_date}`}</div>
            <div className="text-muted-foreground">Due {invoice.due_date ?? "—"}</div>
          </div>
        </div>

        {invoice.billing_review_reason && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{invoice.billing_review_reason}</p>}
        {invoice.shipments && <div className="grid grid-cols-2 gap-2 border-y py-3 text-xs"><span>Container: <b>{invoice.shipments.container_no || invoice.shipments.code}</b></span><span>Seal: {invoice.shipments.seal_no || "—"}</span><span>Vessel: {invoice.shipments.vessel_or_flight || "—"}</span><span>B/L: {invoice.shipments.bol_no || "—"}</span><span>{invoice.shipments.port_of_loading || "—"} → {invoice.shipments.port_of_discharge || "—"}</span><span>ETD {invoice.shipments.etd || "—"} · ETA {invoice.shipments.eta || "—"}</span></div>}
        {invoice.status === "draft" ? (
          <DraftItemsEditor
            invoiceId={id}
            shipmentId={invoice.shipment_id}
            dueDate={invoice.due_date}
            notes={invoice.notes}
            onDirty={setDraftDirty}
            currency={invoice.currency}
            items={(items ?? []).map((it) => ({
              id: it.id,
              description: it.description,
              qty: Number(it.qty),
              unit_price: Number(it.unit_price),
            }))}
            onSaved={() => {
              qc.invalidateQueries({ queryKey: ["invoice-items", id] });
              qc.invalidateQueries({ queryKey: ["invoice-detail", id] });
              onChanged();
            }}
          />
        ) : (
        <div>
          <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
            Line items
          </div>
          <div className="rounded-md border">
            {items?.map((it) => (
                <div
                key={it.id}
                className="flex items-center justify-between border-b px-3 py-2 text-sm last:border-b-0"
              >
                <div>
                  {it.description} <span className="text-muted-foreground">× {Number(it.qty)}</span>
                </div>
                <div className="font-semibold">
                  {invoice.currency} {Number(it.amount).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        <div className="grid grid-cols-3 gap-3 rounded-md bg-muted p-3 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Total</div>
            <div className="font-bold">
              {invoice.currency} {Number(invoice.total).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Paid</div>
            <div className="font-bold text-emerald-700">
              {invoice.currency} {Number(invoice.amount_paid).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Outstanding</div>
            <div className="font-bold text-brand-orange">
              {invoice.currency} {outstanding.toFixed(2)}
            </div>
          </div>
        </div>

        {payments && payments.length > 0 && (
          <div>
            <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
              Payment history
            </div>
            <div className="rounded-md border">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-b px-3 py-2 text-sm last:border-b-0"
                >
                  <div>
                    {new Date(p.received_at).toLocaleDateString()} — {p.method.replace("_", " ")}{" "}
                    {p.reference ? `(${p.reference})` : ""}
                  </div>
                  <div className="font-semibold text-emerald-700">
                    {p.currency} {Number(p.amount).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {invoice.status === "draft" && (
              <Button size="sm" variant="outline" disabled={draftDirty || setStatus.isPending || !items?.length} onClick={() => setStatus.mutate("sent")}>
                Issue invoice
              </Button>
            )}
            {invoice.status !== "void" && invoice.status !== "paid" && (
              <Button
                size="sm"
                variant="outline"
                className="text-red-600"
                onClick={() => setStatus.mutate("void")}
              >
                Void
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              className="border-emerald-600 text-emerald-700 hover:bg-emerald-50"
              disabled={invoice.status === "draft"}
              onClick={() => {
                const name = invoice.customer?.full_name ?? "there";
                const msg = waTemplates.invoiceIssued(
                  name,
                  invoice.number,
                  invoice.currency,
                  Number(invoice.total),
                  invoice.due_date,
                );
                if (!openWhatsApp(invoice.customer?.phone, msg))
                  toast.error("No valid phone number on file");
              }}
            >
              <MessageCircle className="mr-2 h-4 w-4" /> Notify on WhatsApp
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Copy message (use if WhatsApp Web won't refresh an already-open chat)"
              disabled={invoice.status === "draft"}
              onClick={async () => {
                const name = invoice.customer?.full_name ?? "there";
                const msg = waTemplates.invoiceIssued(
                  name,
                  invoice.number,
                  invoice.currency,
                  Number(invoice.total),
                  invoice.due_date,
                );
                if (await copyToClipboard(msg))
                  toast.success("Message copied — paste it into the chat");
                else toast.error("Couldn't copy — check clipboard permissions");
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadPdf}>
              <Download className="mr-2 h-4 w-4" /> Download PDF
            </Button>
          </div>
          {outstanding > 0 && !["void", "draft"].includes(invoice.status) && (
            <Dialog open={payOpen} onOpenChange={setPayOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-brand-orange hover:bg-brand-orange/90">
                  Record payment
                </Button>
              </DialogTrigger>
              <RecordPaymentDialog
                invoiceId={id}
                invoiceNumber={invoice.number}
                customerId={invoice.customer_id ?? ""}
                customerName={invoice.customer?.full_name ?? "there"}
                customerPhone={invoice.customer?.phone}
                currency={invoice.currency}
                maxAmount={outstanding}
                onDone={() => {
                  setPayOpen(false);
                  qc.invalidateQueries({ queryKey: ["invoice-detail", id] });
                  qc.invalidateQueries({ queryKey: ["invoice-payments", id] });
                  onChanged();
                }}
              />
            </Dialog>
          )}
        </DialogFooter>
      </div>
    </DialogContent>
  );
}

function RecordPaymentDialog({
  invoiceId,
  invoiceNumber,
  customerId,
  customerName,
  customerPhone,
  currency,
  maxAmount,
  onDone,
}: {
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null | undefined;
  currency: string;
  maxAmount: number;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(maxAmount.toFixed(2));
  const [requestId] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState<PaymentMethod>("mobile_money");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [paidIn, setPaidIn] = useState<PaidCurrency>("USD");
  const [fxRate, setFxRate] = useState("");

  const mut = useMutation({
    mutationFn: async () => {
      const entered = Number(amount); const rate = Number(fxRate);
      if (!entered || entered <= 0) throw new Error("Enter a valid amount");
      const amt = paidIn === "GHS" ? ghsToUsd(entered, rate) : entered;
      const fxNote = paidIn === "GHS" ? `Received GHS ${entered.toFixed(2)} at 1 USD = GHS ${rate}` : "";
      const allNotes = [fxNote, notes].filter(Boolean).join(" · ");
      const { data: receiptId, error } = await supabase.rpc("record_invoice_payment", { _invoice_id: invoiceId, _amount: amt, _method: method, ...(reference ? { _reference: reference } : {}), ...(allNotes ? { _notes: allNotes } : {}), _request_id: requestId });
      if (error) throw error;
      return { amt, outstanding: Math.max(0, maxAmount - amt), receiptId, receivedGhs: paidIn === "GHS" ? entered : null, rate: rate > 0 ? rate : null };
    },
    onSuccess: (res) => {
      toast.success("Payment recorded");
      if (res.receiptId) printReceipt({ receiptNo: `RCT-${res.receiptId.slice(0,8).toUpperCase()}`, date: new Date().toLocaleString(), customerName, mark: null, method, reference: reference || null, lines: [{ invoice: invoiceNumber, amount: res.amt, currency }], balance: `USD ${res.outstanding.toFixed(2)}`, balanceUsd: res.outstanding, fxRate: res.rate, receivedGhs: res.receivedGhs });
      const msg = waTemplates.paymentReceived(
        customerName,
        invoiceNumber,
        currency,
        res.amt,
        res.outstanding,
      );
      openWhatsApp(customerPhone, msg);
      onDone();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mut.mutate();
        }}
        className="grid gap-3"
      >
        <PaidCurrencyFields currency={paidIn} onCurrency={setPaidIn} rate={fxRate} onRate={setFxRate} amount={amount} />
        <div className="grid gap-2">
          <Label>Amount ({paidIn})</Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            max={paidIn === "USD" ? maxAmount : undefined}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <div className="text-xs text-muted-foreground">
            Outstanding: {currency} {maxAmount.toFixed(2)}
          </div>
        </div>
        <div className="grid gap-2">
          <Label>Method</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mobile_money">Mobile money</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="bank">Bank transfer</SelectItem>
              <SelectItem value="paystack">Paystack</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label>Reference</Label>
          <Input
            placeholder="MoMo transaction ID, etc."
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label>Notes</Label>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <DialogFooter>
          <Button
            type="submit"
            disabled={mut.isPending}
            className="bg-brand-orange hover:bg-brand-orange/90"
          >
            {mut.isPending ? "Saving…" : "Record payment"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

type DraftLine = { id?: string; description: string; qty: number; unit_price: number };

function DraftItemsEditor({
  invoiceId,
  shipmentId, dueDate, notes, onDirty,
  currency,
  items,
  onSaved,
}: {
  invoiceId: string;
  shipmentId: string | null; dueDate: string | null; notes: string | null; onDirty: (dirty: boolean) => void;
  currency: string;
  items: DraftLine[];
  onSaved: () => void;
}) {
  const [lines, setLines] = useState<DraftLine[] | null>(null);
  const rows = lines ?? items;
  const [container, setContainer] = useState(shipmentId ?? "none");
  const [due, setDue] = useState(dueDate ?? "");
  const [memo, setMemo] = useState(notes ?? "");
  const { data: options } = useQuery({ queryKey: ["invoice-shipment-options"], queryFn: async () => {
    const { data, error } = await supabase.from("shipments").select("id,code,container_no").neq("status", "cancelled").order("created_at", { ascending: false });
    if (error) throw error; return data ?? [];
  } });
  const total = rows.reduce((t, r) => t + r.qty * r.unit_price, 0);

  function update(idx: number, patch: Partial<DraftLine>) {
    onDirty(true);
    setLines(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  const save = useMutation({
    mutationFn: async () => {
      const valid = rows.filter((r) => r.description.trim());
      const { error } = await supabase.rpc("save_invoice_draft", { _invoice_id: invoiceId, _lines: valid, ...(container !== "none" ? { _shipment_id: container } : {}), ...(due ? { _due_date: due } : {}), ...(memo ? { _notes: memo } : {}) });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Draft saved");
      onDirty(false);
      setLines(null);
      onSaved();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div className="grid gap-2">
      <div className="grid gap-3 sm:grid-cols-2"><div className="grid gap-2"><Label>Container / shipment</Label><Select value={container} onValueChange={(v) => { setContainer(v); onDirty(true); }}><SelectTrigger aria-label="Invoice container"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Non-cargo / unassigned</SelectItem>{options?.map((s) => <SelectItem key={s.id} value={s.id}>{s.container_no || s.code}</SelectItem>)}</SelectContent></Select></div><div className="grid gap-2"><Label>Due date</Label><Input type="date" value={due} onChange={(e) => { setDue(e.target.value); onDirty(true); }} /></div></div>
      <Label>Notes</Label><Textarea value={memo} onChange={(e) => { setMemo(e.target.value); onDirty(true); }} />

      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">
          Line items (draft — edit before issuing)
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => { onDirty(true); setLines([...rows, { description: "", qty: 1, unit_price: 0 }]); }}
        >
          <Plus className="mr-1 h-3 w-3" /> Add line
        </Button>
      </div>
      <div className="grid grid-cols-12 gap-2 text-xs text-muted-foreground">
        <span className="col-span-6">Description</span>
        <span className="col-span-2">Qty / CBM</span>
        <span className="col-span-3">Rate ({currency})</span>
      </div>
      {rows.map((r, idx) => (
        <div key={r.id ?? `new-${idx}`} className="grid grid-cols-12 gap-2">
          <Input
            className="col-span-6"
            aria-label="Description"
            value={r.description}
            onChange={(e) => update(idx, { description: e.target.value })}
          />
          <Input
            className="col-span-2"
            type="number"
            step="0.001"
            aria-label="Quantity"
            value={r.qty}
            onChange={(e) => update(idx, { qty: Number(e.target.value) })}
          />
          <Input
            className="col-span-3"
            type="number"
            step="0.01"
            aria-label="Rate"
            value={r.unit_price}
            onChange={(e) => update(idx, { unit_price: Number(e.target.value) })}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="col-span-1"
            aria-label="Remove line"
            onClick={() => { onDirty(true); setLines(rows.filter((_, i) => i !== idx)); }}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <span className="text-sm">
          New total: <b>{currency} {total.toFixed(2)}</b>
        </span>
        <Button
          size="sm"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </div>
  );
}
