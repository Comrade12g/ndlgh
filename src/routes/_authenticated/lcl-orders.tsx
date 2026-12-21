import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ops/PageHeader";
import { STAGE_LABEL } from "@/lib/cargo-pipeline";
import { downloadCsv } from "@/lib/download-csv";
import { lclOrders, lclOrdersCsv, type LclOrder } from "@/lib/stock";
import { useOrderInvoices, useStockParcels } from "@/lib/stock-data";

export const Route = createFileRoute("/_authenticated/lcl-orders")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q ? { q } : {};
  },
  head: () => ({
    meta: [
      { title: "LCL orders | NDL Ops" },
      { name: "description", content: "One order per customer per container, with cargo totals and amount receivable." },
      { property: "og:title", content: "LCL orders | NDL Ops" },
      { property: "og:description", content: "One order per customer per container, with cargo totals and amount receivable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LclOrdersPage,
});

const n = (v: number, d = 0) => v.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });

function LclOrdersPage() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const parcels = useStockParcels();
  const invoices = useOrderInvoices();

  const orders = useMemo(() => lclOrders(parcels.data ?? [], invoices.data ?? []), [parcels.data, invoices.data]);
  const shown = useMemo(() => {
    const t = q?.trim().toLowerCase();
    if (!t) return orders;
    return orders.filter((o) => [o.orderNo, o.mark, o.customerName, o.containerNo].filter(Boolean).join(" ").toLowerCase().includes(t));
  }, [orders, q]);
  const groups = useMemo(() => {
    const map = new Map<string, LclOrder[]>();
    for (const o of shown) map.set(o.shipmentId ?? "stock", [...(map.get(o.shipmentId ?? "stock") ?? []), o]);
    return [...map.values()];
  }, [shown]);
  const sum = (rows: LclOrder[]) =>
    rows.reduce(
      (a, o) => ({ pieces: a.pieces + o.pieces, kgs: a.kgs + o.kgs, cbm: a.cbm + o.cbm, rec: a.rec + o.receivableUsd, paid: a.paid + o.paidUsd }),
      { pieces: 0, kgs: 0, cbm: 0, rec: 0, paid: 0 },
    );
  const failed = parcels.isError || invoices.isError;

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Freight"
        title="LCL orders"
        description="One order per customer per container. Cargo still waiting in the warehouse is listed first as its own order."
        actions={
          <Button variant="outline" disabled={shown.length === 0} onClick={() => downloadCsv("ndl-lcl-orders.csv", lclOrdersCsv(shown))}>
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
        }
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search orders"
          placeholder="Search order, mark, customer or container"
          className="pl-9"
          value={q ?? ""}
          onChange={(e) => navigate({ to: ".", search: e.target.value ? { q: e.target.value } : {}, replace: true })}
        />
      </div>

      {failed ? (
        <p role="alert" className="text-sm text-destructive">Orders could not be loaded. Please refresh the page.</p>
      ) : parcels.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading orders…</p>
      ) : shown.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">No orders match.</Card>
      ) : (
        <div className="space-y-5">
          {groups.map((rows) => {
            const first = rows[0];
            if (!first) return null;
            const t = sum(rows);
            return (
              <Card key={first.shipmentId ?? "stock"} className="min-w-0 overflow-hidden">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b bg-muted/40 px-4 py-3">
                  <h2 className="font-display text-base font-bold text-brand-navy">
                    {first.shipmentCode ? [first.shipmentCode, first.containerNo].filter(Boolean).join(" · ") : "In warehouse — not loaded yet"}
                  </h2>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {rows.length} orders · {n(t.pieces)} ctns · {n(t.kgs, 1)} kg · {n(t.cbm, 3)} CBM
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead>
                      <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2 text-left font-semibold">Order no.</th>
                        <th className="px-2 py-2 text-left font-semibold">Customer</th>
                        <th className="px-2 py-2 text-left font-semibold">Stock status</th>
                        <th className="px-2 py-2 text-right font-semibold">Ctns</th>
                        <th className="px-2 py-2 text-right font-semibold">KGS</th>
                        <th className="px-2 py-2 text-right font-semibold">CBM</th>
                        <th className="px-2 py-2 text-right font-semibold">Receivable USD</th>
                        <th className="px-2 py-2 text-right font-semibold">Paid</th>
                        <th className="px-4 py-2 text-right font-semibold">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {rows.map((o) => (
                        <tr key={o.key} className="border-b last:border-0">
                          <td className="px-4 py-2 font-semibold text-brand-navy">{o.orderNo}</td>
                          <td className="px-2 py-2">
                            <span className={o.mark === "UNMATCHED" ? "font-semibold text-brand-orange" : ""}>{o.mark}</span>
                            {o.customerName && <span className="text-muted-foreground"> · {o.customerName}</span>}
                          </td>
                          <td className="px-2 py-2">{STAGE_LABEL[o.stage]}</td>
                          <td className="px-2 py-2 text-right">{n(o.pieces)}</td>
                          <td className="px-2 py-2 text-right">{n(o.kgs, 1)}</td>
                          <td className="px-2 py-2 text-right">{n(o.cbm, 3)}</td>
                          <td className="px-2 py-2 text-right">
                            {o.receivableUsd === 0 ? (
                              <span className="text-muted-foreground">Not invoiced</span>
                            ) : (
                              <>
                                {n(o.receivableUsd, 2)}
                                {o.hasDraft && <span className="ml-1 text-xs text-brand-orange">draft</span>}
                              </>
                            )}
                          </td>
                          <td className="px-2 py-2 text-right">{o.receivableUsd ? n(o.paidUsd, 2) : "—"}</td>
                          <td className="px-4 py-2 text-right font-semibold">{o.receivableUsd ? n(o.receivableUsd - o.paidUsd, 2) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="tabular-nums">
                      <tr className="border-t-2 font-bold text-brand-navy">
                        <td className="px-4 py-2" colSpan={3}>Total</td>
                        <td className="px-2 py-2 text-right">{n(t.pieces)}</td>
                        <td className="px-2 py-2 text-right">{n(t.kgs, 1)}</td>
                        <td className="px-2 py-2 text-right">{n(t.cbm, 3)}</td>
                        <td className="px-2 py-2 text-right">{n(t.rec, 2)}</td>
                        <td className="px-2 py-2 text-right">{n(t.paid, 2)}</td>
                        <td className="px-4 py-2 text-right">{n(t.rec - t.paid, 2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
