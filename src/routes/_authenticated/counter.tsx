import { printReceipt } from "@/lib/print-receipt";
import { ghsToUsd } from "@/lib/fx";
import { PaidCurrencyFields, type PaidCurrency } from "@/components/payments/PaidCurrencyFields";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { Search, Wallet, PackageCheck, Printer, Ship, Warehouse, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";
import { sanitizePostgrestTerm } from "@/lib/utils";
import { canReleaseCargo, groupCargoByShipment, isIssuedInvoice } from "@/lib/container-billing";
import { AT_GHANA, IN_TRANSIT, AT_CHINA, outstanding } from "@/lib/cargo-math";
import { openWhatsApp } from "@/lib/whatsapp";
import { PrintStatementMenu } from "@/components/ops/PrintStatementMenu";

export const Route = createFileRoute("/_authenticated/counter")({
  head: () => ({ meta: [{ title: "Container release counter | NDL Ops" }, { name: "description", content: "Record container invoice payments and release paid NDL cargo." }, { property: "og:title", content: "Container release counter | NDL Ops" }, { property: "og:description", content: "Container-specific payment and cargo collection." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: CounterPage,
});

type Method = "mobile_money" | "cash" | "bank" | "card";

function CounterPage() {
  const qc = useQueryClient();
  const { data: canTakePayment = false } = useQuery({
    queryKey: ["counter-can-pay"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return false;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      return (data ?? []).some((r) => ["admin", "accountant", "sales_accountant"].includes(r.role));
    },
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<Method>("mobile_money");
  const [reference, setReference] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [paidIn, setPaidIn] = useState<PaidCurrency>("USD");
  const [fxRate, setFxRate] = useState("");
  const [containerId, setContainerId] = useState("all");
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());

  useEffect(() => inputRef.current?.focus(), []);

  const { data: matches } = useQuery({
    queryKey: ["counter-search", query],
    enabled: query.length >= 2,
    queryFn: async () => {
      const t = sanitizePostgrestTerm(query.toUpperCase().startsWith("ND") ? query.toUpperCase() : query);
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, phone, shipping_mark")
        .or(`shipping_mark.ilike.%${t}%,phone.ilike.%${t}%,full_name.ilike.%${t}%`)
        .limit(8);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (matches?.length === 1) setCustomerId(matches[0].id);
  }, [matches]);

  const { data: file, isLoading } = useQuery({
    queryKey: ["counter-file", customerId],
    enabled: !!customerId,
    queryFn: async () => {
      const id = customerId;
      if (!id) throw new Error("Select customer");
      const [p, pk, inv] = await Promise.all([
        supabase.from("profiles").select("id, full_name, phone, shipping_mark").eq("id", id).single(),
        supabase
          .from("packages")
          .select("id, tracking_code, external_tracking, description, pieces, weight_kg, cbm, status, received_at, warehouse_code")
          .eq("customer_id", id)
          .neq("status", "delivered")
          .order("received_at", { ascending: false }),
        supabase
          .from("invoices")
          .select("id, number, currency, total, amount_paid, status, issue_date, shipment_id, is_consolidated, billing_review_reason")
          .eq("customer_id", id)
          .eq("is_consolidated", false)
          .neq("status", "void")
          .order("issue_date"),
      ]);
      if (p.error) throw p.error;
      if (pk.error) throw pk.error;
      if (inv.error) throw inv.error;
      const [links, items] = await Promise.all([
        supabase.from("shipment_packages").select("package_id,shipment_id,packages!inner(customer_id)").eq("packages.customer_id", id),
        inv.data?.length ? supabase.from("invoice_items").select("invoice_id,package_id").in("invoice_id", inv.data.map((i) => i.id)) : Promise.resolve({ data: [], error: null }),
      ]);
      if (links.error) throw links.error;
      if (items.error) throw items.error;
      const ids = [...new Set((links.data ?? []).map((l) => l.shipment_id))];
      const shipments = ids.length ? await supabase.from("shipments").select("id,code,container_no,status").in("id", ids) : { data: [], error: null };
      if (shipments.error) throw shipments.error;
      return { profile: p.data, packages: pk.data ?? [], invoices: inv.data ?? [], links: links.data ?? [], items: items.data ?? [], shipments: shipments.data ?? [] };
    },
  });

  const packages = file?.packages ?? [];
  const groups = groupCargoByShipment(packages, file?.links ?? []);
  const scopedPackages = containerId === "all" ? packages : groups.get(containerId) ?? [];
  const atGhana = scopedPackages.filter((p) => (AT_GHANA as readonly string[]).includes(p.status));
  const transit = packages.filter((p) => (IN_TRANSIT as readonly string[]).includes(p.status));
  const china = packages.filter((p) => (AT_CHINA as readonly string[]).includes(p.status));
  const invoices = (file?.invoices ?? []).filter((i) => isIssuedInvoice(i) && i.status !== "paid" && (containerId === "all" || i.shipment_id === containerId));
  const eligible = (pid: string) => containerId !== "all" && canReleaseCargo(pid, containerId, file?.invoices ?? [], file?.items ?? [], file?.links ?? []);
  const balances = invoices.reduce<Record<string, number>>((acc, i) => {
    acc[i.currency] = (acc[i.currency] ?? 0) + outstanding(i.total, i.amount_paid);
    return acc;
  }, {});
  const owes = Object.values(balances).some((v) => v > 0);
  const cbmGh = atGhana.reduce((s, p) => s + Number(p.cbm), 0);

  useEffect(() => {
    setSelected(new Set(atGhana.filter((p) => eligible(p.id)).map((p) => p.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, containerId]);

  const pay = useMutation({
    mutationFn: async () => {
      const entered = Number(payAmount); const rate = Number(fxRate);
      const inv = invoices.find((i) => i.id === paymentInvoiceId);
      if (!inv) throw new Error("Choose an invoice");
      if (!(entered > 0)) throw new Error("Enter a valid amount");
      const amount = paidIn === "GHS" ? ghsToUsd(entered, rate) : entered;
      const fxNote = paidIn === "GHS" ? `Received GHS ${entered.toFixed(2)} at 1 USD = GHS ${rate}` : null;
      const { data: receiptId, error } = await supabase.rpc("record_invoice_payment", { _invoice_id: inv.id, _amount: amount, _method: method, ... (reference ? { _reference: reference } : {}), ...(fxNote ? { _notes: fxNote } : {}), _request_id: requestId });
      if (error) throw error;
      return { receiptId, inv, amount, receivedGhs: paidIn === "GHS" ? entered : null, rate: rate > 0 ? rate : null };
    },
    onSuccess: ({ receiptId, inv, amount, receivedGhs, rate }) => {
      toast.success("Payment recorded");
      const prof = file?.profile;
      printReceipt({ receiptNo: `RCT-${(receiptId ?? requestId).slice(0,8).toUpperCase()}`, date: new Date().toLocaleString(), customerName: prof?.full_name ?? "Customer", mark: prof?.shipping_mark ?? null, method, reference: reference || null, lines: [{ invoice: inv.number, amount, currency: "USD" }], balance: `USD ${Math.max(0, outstanding(inv.total, inv.amount_paid) - amount).toFixed(2)}`, balanceUsd: Math.max(0, outstanding(inv.total, inv.amount_paid) - amount), fxRate: rate, receivedGhs });
      setPayAmount(""); setReference(""); setRequestId(crypto.randomUUID());
      qc.invalidateQueries({ queryKey: ["counter-file", customerId] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const release = useMutation({
    mutationFn: async () => {
      const ids = Array.from(selected);
      if (!ids.length) throw new Error("Tick the parcels being collected");
      if (!customerId || ["all", "review", "unassigned"].includes(containerId)) throw new Error("Choose a container");
      const { data: releaseId, error } = await supabase.rpc("release_container_cargo", { _customer_id: customerId, _shipment_id: containerId, _package_ids: ids });
      if (error) throw error;
      return { ids, releaseId };
    },
    onSuccess: ({ ids, releaseId }) => {
      printGatePass(ids, releaseId);
      toast.success(`${ids.length} parcel(s) released`);
      qc.invalidateQueries({ queryKey: ["counter-file", customerId] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  function printGatePass(ids: string[], releaseId?: string | null) {
    const pf = file?.profile;
    const rows = packages.filter((p) => ids.includes(p.id));
    const w = window.open("", "_blank", "width=420,height=640");
    if (!w || !pf) return;
    const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    w.document.write(`<html><head><title>Gate pass</title><style>body{font-family:sans-serif;padding:16px}td,th{border-bottom:1px solid #ccc;padding:4px;font-size:12px;text-align:left}table{width:100%;border-collapse:collapse}</style></head><body>
      <h2 style="margin:0">NDL Gate Pass${releaseId ? "" : " — PREVIEW"}</h2><p>${new Date().toLocaleString()}</p><p>${esc(releaseId ? `GP-${releaseId.slice(0,8).toUpperCase()}` : "Not authorization to release")}</p><p>Container: ${esc(file?.shipments.find((s) => s.id === containerId)?.container_no || file?.shipments.find((s) => s.id === containerId)?.code || "—")}</p>
      <p><b>${esc(pf.shipping_mark)}</b> · ${esc(pf.full_name)} · ${esc(pf.phone)}</p>
      <table><tr><th>Ref</th><th>Pcs</th><th>CBM</th><th>Kg</th></tr>
      ${rows.map((r) => `<tr><td>${esc(r.external_tracking || r.tracking_code)}</td><td>${esc(r.pieces)}</td><td>${Number(r.cbm).toFixed(3)}</td><td>${esc(r.weight_kg)}</td></tr>`).join("")}
      </table><p>Balance at release: ${releaseId ? "Container cargo paid and verified" : "Preview only"}</p>
      <p style="margin-top:40px">Released by: __________ &nbsp; Customer sign: __________</p>
      <script>window.print()</script></body></html>`);
    w.document.close();
  }

  const pf = file?.profile;

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Accra warehouse"
        title="Front counter"
        description="Type or scan a mark (ND0060), phone or name. See everything, take payment and release in one screen."
      />

      <form
        className="relative mb-6 max-w-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          setCustomerId(null); setContainerId("all"); setPaymentInvoiceId("");
          setQuery(term.trim());
        }}
      >
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="ND0060, 0244…, or customer name — press Enter"
          className="h-14 pl-12 text-lg"
          aria-label="Find customer"
        />
      </form>

      {!customerId && matches && matches.length > 1 && (
        <Card className="mb-6 max-w-2xl divide-y">
          {matches.map((m) => (
            <Button variant="ghost" key={m.id} onClick={() => { setCustomerId(m.id); setContainerId("all"); setPaymentInvoiceId(""); }} className="flex h-auto w-full justify-between gap-3 whitespace-normal p-3 text-left">
              <span><b className="text-brand-navy">{m.shipping_mark}</b> · {m.full_name}</span>
              <span className="text-muted-foreground">{m.phone}</span>
            </Button>
          ))}
        </Card>
      )}
      {query && matches?.length === 0 && <p className="text-muted-foreground">No customer found for “{query}”.</p>}
      {isLoading && <p className="text-muted-foreground">Loading…</p>}

      {pf && (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-brand-orange p-5">
            <div>
              <div className="font-display text-3xl font-extrabold text-brand-navy">{pf.shipping_mark}</div>
              <div className="text-lg">{pf.full_name}</div>
              <div className="text-sm text-muted-foreground">{pf.phone}</div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <Stat icon={Warehouse} label="Ready in Accra" value={`${atGhana.length}`} sub={`${cbmGh.toFixed(3)} CBM`} />
              <Stat icon={Ship} label="On the way" value={`${transit.length}`} />
              <Stat icon={Wallet} label="Balance" value={owes ? Object.entries(balances).filter(([, v]) => v > 0).map(([c, v]) => `${c} ${v.toFixed(2)}`).join(" / ") : "Paid"} tone={owes ? "warn" : "ok"} />
            </div>
            {customerId && <PrintStatementMenu customerId={customerId} />}
            {pf.phone && (
              <Button variant="outline" onClick={() => openWhatsApp(pf.phone, `Hello ${pf.full_name ?? ""}, this is NDL front desk.`)}>
                <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
              </Button>
            )}
          </Card>

          <div className="grid max-w-xl gap-2"><LabelText /><Select value={containerId} onValueChange={(v) => { setContainerId(v); setPaymentInvoiceId(""); setPayAmount(""); }}><SelectTrigger aria-label="Counter container"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All containers — overview</SelectItem>{file?.shipments.map((s) => <SelectItem key={s.id} value={s.id}>{s.container_no || s.code} · {s.status}</SelectItem>)}{groups.has("unassigned") && <SelectItem value="unassigned">Warehouse / unassigned</SelectItem>}{groups.has("review") && <SelectItem value="review">Multiple assignments — review</SelectItem>}</SelectContent></Select></div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <h2 className="mb-3 font-display text-lg font-bold text-brand-navy">Ready for pickup ({atGhana.length})</h2>
              {atGhana.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing in the Accra warehouse for this customer.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-muted-foreground">
                    <tr><th className="w-8" /><th>Ref</th><th>Description</th><th>Pcs</th><th>CBM</th><th>Kg</th></tr>
                  </thead>
                  <tbody>
                    {atGhana.map((p) => (
                      <tr key={p.id} className="border-t">
                        <td className="py-2">
                          <Checkbox
                            disabled={!eligible(p.id)}
                            checked={selected.has(p.id)}
                            onCheckedChange={(v) => {
                              const s = new Set(selected);
                              if (v) s.add(p.id); else s.delete(p.id);
                              setSelected(s);
                            }}
                            aria-label={`Select ${p.tracking_code}`}
                          />
                        </td>
                        <td className="font-mono">{p.external_tracking || p.tracking_code}</td>
                        <td>{p.description ?? "—"}</td>
                        <td>{p.pieces}</td>
                        <td>{Number(p.cbm).toFixed(3)}</td>
                        <td>{p.weight_kg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  className="bg-brand-orange hover:bg-brand-orange/90"
                  disabled={!selected.size || release.isPending || Array.from(selected).some((id) => !eligible(id))}
                  onClick={() => {
                    release.mutate();
                  }}
                >
                  <PackageCheck className="mr-2 h-4 w-4" /> Release {selected.size} & print gate pass
                </Button>
                {atGhana.some((p) => !eligible(p.id)) && <span className="text-sm font-medium text-destructive">Choose one container; only paid, verified cargo can be released.</span>}
              </div>

              {(transit.length > 0 || china.length > 0) && (
                <div className="mt-6">
                  <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Not yet in Accra</h3>
                  <div className="flex flex-wrap gap-2">
                    {[...transit, ...china].map((p) => (
                      <span key={p.id} className="flex items-center gap-2 rounded border px-2 py-1 text-xs">
                        <span className="font-mono">{p.external_tracking || p.tracking_code}</span>
                        <StatusBadge tone={statusTone(p.status)}>{p.status.replace(/_/g, " ")}</StatusBadge>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 font-display text-lg font-bold text-brand-navy">Take payment</h2>
              {invoices.length === 0 ? (
                <p className="text-sm text-muted-foreground">No open invoices.</p>
              ) : (
                <ul className="mb-4 space-y-1 text-sm">
                  {invoices.map((i) => (
                    <li key={i.id} className="flex justify-between">
                      <span>{i.number}</span>
                      <b>{i.currency} {outstanding(i.total, i.amount_paid).toFixed(2)}</b>
                    </li>
                  ))}
                </ul>
              )}
              <div className="space-y-3">
                <Select value={paymentInvoiceId} onValueChange={(v) => { setPaymentInvoiceId(v); const inv = invoices.find((i) => i.id === v); setPayAmount(inv ? outstanding(inv.total,inv.amount_paid).toFixed(2) : ""); }}><SelectTrigger aria-label="Payment invoice"><SelectValue placeholder="Choose invoice" /></SelectTrigger><SelectContent>{invoices.map((i) => <SelectItem key={i.id} value={i.id}>{i.number} · USD {outstanding(i.total,i.amount_paid).toFixed(2)}</SelectItem>)}</SelectContent></Select>
                <PaidCurrencyFields currency={paidIn} onCurrency={setPaidIn} rate={fxRate} onRate={setFxRate} amount={payAmount} />
                <Input type="number" inputMode="decimal" placeholder={`Amount received (${paidIn})`} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} aria-label="Amount received" />
                <Select value={method} onValueChange={(v) => setMethod(v as Method)}>
                  <SelectTrigger aria-label="Payment method"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mobile_money">Mobile Money</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank">Bank transfer</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                  </SelectContent>
                </Select>
                <Input placeholder="MoMo / bank reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} aria-label="Reference" />
                {canTakePayment ? (
                  <Button className="w-full" disabled={!paymentInvoiceId || pay.isPending} onClick={() => pay.mutate()}>
                    <Wallet className="mr-2 h-4 w-4" /> Record payment
                  </Button>
                ) : (
                  <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
                    Only an accountant or admin can record payments. Ask them to confirm this payment.
                  </p>
                )}
                <Button variant="ghost" className="w-full" onClick={() => printGatePass(Array.from(selected))} disabled={!selected.size}>
                  <Printer className="mr-2 h-4 w-4" /> Preview gate pass
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub, tone }: { icon: typeof Ship; label: string; value: string; sub?: string; tone?: "ok" | "warn" }) {
  return (
    <div className="min-w-24">
      <Icon className="mx-auto h-5 w-5 text-brand-sky" />
      <div className={`font-display text-xl font-extrabold ${tone === "warn" ? "text-destructive" : "text-brand-navy"}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}{sub ? ` · ${sub}` : ""}</div>
    </div>
  );
}

function LabelText() { return <div className="text-sm font-semibold text-brand-navy">Container for payment & collection</div>; }
