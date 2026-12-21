import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/ops/PageHeader";
import { PackagePhotos } from "@/components/ops/PackagePhotos";
import { supabase } from "@/integrations/supabase/client";
import { STAGE_LABEL, STAGE_ORDER, stageOf } from "@/lib/cargo-pipeline";
import { downloadCsv } from "@/lib/download-csv";
import { dateKey } from "@/lib/ops-home";
import { filterStock, stockByCustomer, stockCsv, stockSummaryCsv } from "@/lib/stock";
import { useStockParcels } from "@/lib/stock-data";

const KEYS = ["q", "wh", "from", "to", "loaded", "stage", "container", "tab"] as const;
type StockSearch = Partial<Record<(typeof KEYS)[number], string>>;

function cleanSearch(s: Record<string, unknown>): StockSearch {
  const out: StockSearch = {};
  for (const k of KEYS) {
    const v = s[k];
    if (typeof v === "string" && v) out[k] = v;
  }
  return out;
}

export const Route = createFileRoute("/_authenticated/stock")({
  validateSearch: cleanSearch,
  head: () => ({
    meta: [
      { title: "Stock statistics | NDL Ops" },
      { name: "description", content: "Filter and export every parcel in stock by date, warehouse, customer, container and loading status." },
      { property: "og:title", content: "Stock statistics | NDL Ops" },
      { property: "og:description", content: "Filter and export every parcel in stock by date, warehouse, customer, container and loading status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StockPage,
});

const n = (v: number, d = 0) => v.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
const ALL = "all";
const MAX_ROWS = 500;

function StockPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const parcels = useStockParcels();
  const warehouses = useQuery({
    queryKey: ["warehouses-all"],
    queryFn: async () => (await supabase.from("warehouses").select("code, name").order("code")).data ?? [],
  });
  const set = (key: (typeof KEYS)[number], value: string) =>
    navigate({ to: ".", search: (prev) => cleanSearch({ ...prev, [key]: value === ALL ? "" : value }), replace: true });

  const all = parcels.data ?? [];
  const containers = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of all) if (p.shipmentId) map.set(p.shipmentId, [p.shipmentCode, p.containerNo].filter(Boolean).join(" · "));
    return [...map.entries()].sort((a, b) => b[1].localeCompare(a[1]));
  }, [all]);
  const rows = useMemo(() => filterStock(all, search), [all, search]);
  const summary = useMemo(() => stockByCustomer(rows), [rows]);
  const total = rows.reduce((a, p) => ({ pieces: a.pieces + p.pieces, kgs: a.kgs + p.kgs, cbm: a.cbm + p.cbm }), { pieces: 0, kgs: 0, cbm: 0 });
  const isSummary = search.tab === "summary";
  const filtered = KEYS.some((k) => k !== "tab" && search[k]);

  return (
    <div className="p-6 md:p-8">
      <PageHeader
        eyebrow="Warehouse"
        title="Stock statistics"
        description="Every parcel on record. Filter it, then export exactly what you see."
        actions={
          <Button
            variant="outline"
            disabled={rows.length === 0}
            onClick={() =>
              isSummary
                ? downloadCsv("ndl-stock-by-customer.csv", stockSummaryCsv(summary))
                : downloadCsv("ndl-stock-detail.csv", stockCsv(rows))
            }
          >
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
        }
      />

      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1 lg:col-span-2">
          <Label htmlFor="stock-q">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="stock-q" className="pl-9" placeholder="Mark, customer, tracking number or goods" value={search.q ?? ""} onChange={(e) => set("q", e.target.value)} />
          </div>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="stock-from">Received from</Label>
          <Input id="stock-from" type="date" value={search.from ?? ""} onChange={(e) => set("from", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="stock-to">Received to</Label>
          <Input id="stock-to" type="date" value={search.to ?? ""} onChange={(e) => set("to", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label>Receiving warehouse</Label>
          <Select value={search.wh ?? ALL} onValueChange={(v) => set("wh", v)}>
            <SelectTrigger aria-label="Receiving warehouse"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All warehouses</SelectItem>
              {(warehouses.data ?? []).map((w) => (
                <SelectItem key={w.code} value={w.code}>{w.code} — {w.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label>Stock status</Label>
          <Select value={search.stage ?? ALL} onValueChange={(v) => set("stage", v)}>
            <SelectTrigger aria-label="Stock status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {STAGE_ORDER.map((s) => (
                <SelectItem key={s} value={s}>{STAGE_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label>Loading status</Label>
          <Select value={search.loaded ?? ALL} onValueChange={(v) => set("loaded", v)}>
            <SelectTrigger aria-label="Loading status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Loaded and not loaded</SelectItem>
              <SelectItem value="yes">Loaded in a container</SelectItem>
              <SelectItem value="no">Not loaded</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <Label>Container</Label>
          <Select value={search.container ?? ALL} onValueChange={(v) => set("container", v)}>
            <SelectTrigger aria-label="Container"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All containers</SelectItem>
              {containers.map(([id, label]) => (
                <SelectItem key={id} value={id}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" role="tablist" aria-label="Stock view">
          {[
            { key: "", label: "Stock detail" },
            { key: "summary", label: "Stock by customer" },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={(search.tab ?? "") === t.key}
              onClick={() => set("tab", t.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${(search.tab ?? "") === t.key ? "bg-brand-navy text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm tabular-nums">
          <span><strong>{n(rows.length)}</strong> parcels</span>
          <span><strong>{n(total.pieces)}</strong> PCS</span>
          <span><strong>{n(total.kgs, 1)}</strong> KGS</span>
          <span><strong>{n(total.cbm, 3)}</strong> CBM</span>
          {filtered && (
            <Link to="/stock" search={isSummary ? { tab: "summary" } : {}} className="text-xs font-semibold text-brand-orange">Clear filters</Link>
          )}
        </div>
      </div>

      {parcels.isError ? (
        <p role="alert" className="text-sm text-destructive">Stock could not be loaded. Please refresh the page.</p>
      ) : parcels.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading stock…</p>
      ) : rows.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">No parcels match these filters.</Card>
      ) : isSummary ? (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2 text-left font-semibold">Customer</th>
                <th className="px-2 py-2 text-right font-semibold">Parcels</th>
                <th className="px-2 py-2 text-right font-semibold">PCS</th>
                <th className="px-2 py-2 text-right font-semibold">KGS</th>
                <th className="px-2 py-2 text-right font-semibold">CBM</th>
                <th className="px-2 py-2 text-right font-semibold">Loaded CBM</th>
                <th className="px-4 py-2 text-right font-semibold">Not loaded CBM</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {summary.map((r) => (
                <tr key={r.mark} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <span className="font-semibold text-brand-navy">{r.mark}</span>
                    {r.customerName && <span className="text-muted-foreground"> · {r.customerName}</span>}
                  </td>
                  <td className="px-2 py-2 text-right">{n(r.parcels)}</td>
                  <td className="px-2 py-2 text-right">{n(r.pieces)}</td>
                  <td className="px-2 py-2 text-right">{n(r.kgs, 1)}</td>
                  <td className="px-2 py-2 text-right">{n(r.cbm, 3)}</td>
                  <td className="px-2 py-2 text-right">{n(r.loadedCbm, 3)}</td>
                  <td className="px-4 py-2 text-right">{n(r.cbm - r.loadedCbm, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2 text-left font-semibold">Received</th>
                <th className="px-2 py-2 text-left font-semibold">WH</th>
                <th className="px-2 py-2 text-left font-semibold">Customer</th>
                <th className="px-2 py-2 text-left font-semibold">Supplier tracking</th>
                <th className="px-2 py-2 text-left font-semibold">Goods</th>
                <th className="px-2 py-2 text-right font-semibold">PCS</th>
                <th className="px-2 py-2 text-right font-semibold">KGS</th>
                <th className="px-2 py-2 text-right font-semibold">CBM</th>
                <th className="px-2 py-2 text-left font-semibold">Stock status</th>
                <th className="px-2 py-2 text-left font-semibold">Container</th>
                <th className="px-4 py-2 text-left font-semibold">Photo</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.slice(0, MAX_ROWS).map((p) => (
                <tr key={p.id} className="border-b align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-2">{p.receivedAt ? dateKey(new Date(p.receivedAt)) : "—"}</td>
                  <td className="px-2 py-2">{p.warehouse ?? "—"}</td>
                  <td className="px-2 py-2">
                    <span className={p.mark ? "font-semibold text-brand-navy" : "font-semibold text-brand-orange"}>{p.mark ?? "Unmatched"}</span>
                    {p.customerName && <div className="text-xs text-muted-foreground">{p.customerName}</div>}
                  </td>
                  <td className="max-w-52 break-all px-2 py-2 font-mono text-xs">{p.tracking ?? "—"}</td>
                  <td className="max-w-48 px-2 py-2">{p.description ?? "—"}</td>
                  <td className="px-2 py-2 text-right">{n(p.pieces)}</td>
                  <td className="px-2 py-2 text-right">{n(p.kgs, 1)}</td>
                  <td className="px-2 py-2 text-right">{n(p.cbm, 3)}</td>
                  <td className="px-2 py-2">{STAGE_LABEL[stageOf(p.status)]}</td>
                  <td className="px-2 py-2">
                    {p.shipmentCode ? [p.shipmentCode, p.containerNo].filter(Boolean).join(" · ") : <span className="text-muted-foreground">Not loaded</span>}
                  </td>
                  <td className="px-4 py-2">
                    <PackagePhotos
                      packageId={p.id}
                      paths={p.photos}
                      label={p.tracking?.split(",")[0]?.trim() || p.mark || "parcel"}
                      onChanged={() => qc.invalidateQueries({ queryKey: ["stock-parcels"] })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > MAX_ROWS && (
            <p className="border-t px-4 py-3 text-xs text-muted-foreground">
              Showing the first {MAX_ROWS} of {n(rows.length)} parcels. Narrow the filters, or use Export to get them all.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
