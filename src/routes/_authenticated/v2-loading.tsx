import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ops/PageHeader";
import { CONTAINER_SIZES, fillPercent, fillTone, type ContainerSize } from "@/lib/container-capacity";
import { ArrowLeft, ArrowRight, Download, Search } from "lucide-react";
import { customsManifestCsv, unmatchedCount } from "@/lib/customs-manifest";

export const Route = createFileRoute("/_authenticated/v2-loading")({
  head: () => ({ meta: [{ title: "Container loading workbench — NDL" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: LoadingWorkbench,
});

type Pkg = { id: string; tracking_code: string; external_tracking: string | null; shipping_mark: string | null; description: string | null; cbm: number | null; weight_kg: number | null; pieces: number | null };
const PKG_COLS = "id, tracking_code, external_tracking, shipping_mark, description, cbm, weight_kg, pieces";

function Meter({ label, used, cap, unit }: { label: string; used: number; cap: number; unit: string }) {
  const pct = fillPercent(used, cap);
  const tone = fillTone(pct);
  const bar = tone === "over" ? "bg-destructive" : tone === "near" ? "bg-brand-orange" : "bg-brand-sky";
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-muted-foreground">{label}</span><span className="font-semibold text-brand-navy">{used.toFixed(unit === "CBM" ? 2 : 0)} / {cap} {unit} · {pct}%</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-muted"><div className={`h-full ${bar}`} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
    </div>
  );
}

function PkgTable({ rows, sel, toggle, empty }: { rows: Pkg[]; sel: Set<string>; toggle: (id: string) => void; empty: string }) {
  return (
    <div className="max-h-[60vh] overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted text-left text-xs uppercase text-muted-foreground"><tr><th className="p-2 w-8"></th><th className="p-2">Supplier tracking</th><th className="p-2">Mark</th><th className="p-2 text-right">CBM</th><th className="p-2 text-right">KG</th></tr></thead>
        <tbody>
          {!rows.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">{empty}</td></tr>}
          {rows.map((p) => (
            <tr key={p.id} className={`cursor-pointer border-t ${sel.has(p.id) ? "bg-brand-orange/10" : ""}`} onClick={() => toggle(p.id)}>
              <td className="p-2"><input type="checkbox" onClick={e => e.stopPropagation()} onChange={() => toggle(p.id)} checked={sel.has(p.id)} aria-label={`Select ${p.external_tracking || p.tracking_code}`} /></td>
              <td className="p-2 font-mono text-xs font-semibold text-brand-navy">{p.external_tracking || p.tracking_code}<div className="font-sans font-normal text-muted-foreground">{p.description ?? ""}</div></td>
              <td className="p-2 font-mono text-xs">{p.shipping_mark ?? "—"}</td>
              <td className="p-2 text-right">{Number(p.cbm ?? 0).toFixed(3)}</td>
              <td className="p-2 text-right">{Number(p.weight_kg ?? 0).toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoadingWorkbench() {
  const [planned, setPlanned] = useState<Pkg[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [shipmentId, setShipmentId] = useState("");
  const [size, setSize] = useState<ContainerSize>("40HQ");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [drop, setDrop] = useState<Set<string>>(new Set());

  const shipments = useQuery({
    queryKey: ["v2-open-shipments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("shipments").select("id, code, ndl_reference, container_no, seal_no, vessel_or_flight, bol_no, port_of_loading, port_of_discharge, status, mode").in("status", ["planning", "loading"]).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const warehouse = useQuery({
    queryKey: ["v2-warehouse-cargo"],
    queryFn: async () => {
      const { data: linked } = await supabase.from("shipment_packages").select("package_id");
      const taken = new Set((linked ?? []).map((l) => l.package_id));
      const out: Pkg[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from("packages").select(PKG_COLS).in("status", ["received", "weighed"]).order("received_at").range(from, from + 999);
        if (error) throw error;
        out.push(...(data ?? []).filter((p) => !taken.has(p.id)));
        if (!data || data.length < 1000) break;
      }
      return out;
    },
  });
  const loaded = useQuery({
    queryKey: ["v2-container-cargo", shipmentId],
    enabled: !!shipmentId,
    queryFn: async () => {
      const { data, error } = await supabase.from("shipment_packages").select(`packages(${PKG_COLS})`).eq("shipment_id", shipmentId);
      if (error) throw error;
      return (data ?? []).map((r) => r.packages as Pkg | null).filter((p): p is Pkg => !!p);
    },
  });

  const needle = q.trim().toLowerCase();
  const left = useMemo(() => (warehouse.data ?? []).filter((p) => !planned.some(r => r.id === p.id)).concat((loaded.data ?? []).filter(p => removed.has(p.id))).filter((p) => !needle || [p.external_tracking, p.tracking_code, p.shipping_mark, p.description].some((v) => v?.toLowerCase().includes(needle))), [warehouse.data, loaded.data, planned, removed, needle]);
  const right = [...(loaded.data ?? []).filter(p => !removed.has(p.id)), ...planned];
  const sum = (rows: Pkg[], k: "cbm" | "weight_kg") => rows.reduce((t, p) => t + Number(p[k] ?? 0), 0);
  const pickedRows = left.filter((p) => pick.has(p.id));
  const cap = CONTAINER_SIZES[size];

  const qc = useQueryClient();
  const recompute = async () => {
    const { data: links } = await supabase.from("shipment_packages").select("packages(cbm, weight_kg)").eq("shipment_id", shipmentId);
    let total_cbm = 0, total_weight_kg = 0;
    for (const l of links ?? []) { const p = l.packages as { cbm: number | null; weight_kg: number | null } | null; total_cbm += Number(p?.cbm ?? 0); total_weight_kg += Number(p?.weight_kg ?? 0); }
    const { error } = await supabase.from("shipments").update({ total_cbm, total_weight_kg }).eq("id", shipmentId);
    if (error) throw error;
  };
  const refresh = () => { setPick(new Set()); setDrop(new Set()); void qc.invalidateQueries({ queryKey: ["v2-warehouse-cargo"] }); void qc.invalidateQueries({ queryKey: ["v2-container-cargo", shipmentId] }); void qc.invalidateQueries({ queryKey: ["v2-workspace"] }); };
  const load = useMutation({
    mutationFn: async () => {
      const ids = [...pick];
      const { error } = await supabase.from("shipment_packages").insert(ids.map((package_id) => ({ shipment_id: shipmentId, package_id })));
      if (error) throw error;
      const { error: e2 } = await supabase.from("packages").update({ status: "loaded" }).in("id", ids);
      if (e2) throw e2;
      await recompute();
      return ids.length;
    },
    onSuccess: (n) => { toast.success(`${n} parcel(s) loaded into the container`); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not load parcels"),
  });
  const unload = useMutation({
    mutationFn: async () => {
      const ids = [...drop];
      const { error } = await supabase.from("shipment_packages").delete().eq("shipment_id", shipmentId).in("package_id", ids);
      if (error) throw error;
      const { error: e2 } = await supabase.from("packages").update({ status: "received" }).in("id", ids);
      if (e2) throw e2;
      await recompute();
      return ids.length;
    },
    onSuccess: (n) => { toast.success(`${n} parcel(s) taken off the container`); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not unload parcels"),
  });
  void planned; void removed; void setPlanned; void setRemoved;

  const currentShipment = (shipments.data ?? []).find((s) => s.id === shipmentId);
  const downloadManifest = () => {
    if (!currentShipment) return;
    const blob = new Blob([customsManifestCsv(currentShipment, right)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `${currentShipment.container_no || currentShipment.code}-customs-manifest.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const flip = (set: Set<string>, setter: (s: Set<string>) => void) => (id: string) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); setter(n); };

  return (
    <div className="p-4 md:p-8">
      <Link to="/dashboard" className="text-sm text-brand-sky">← Dashboard</Link>
      <PageHeader eyebrow="Operations · new" title="Container loading workbench" description="Warehouse cargo on the left, the container on the right. Watch the fill meters as you load." />

      <Card className="mb-4 grid gap-4 p-4 md:grid-cols-[2fr_1fr_3fr]">
        <label className="text-sm">Container
          <select className="mt-1 w-full rounded-md border bg-background p-2" value={shipmentId} onChange={(e) => { setShipmentId(e.target.value); setDrop(new Set()); setPick(new Set()); setPlanned([]); setRemoved(new Set()); }}>
            <option value="">Choose an open container…</option>
            {(shipments.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.ndl_reference || s.code}{s.container_no ? ` · ${s.container_no}` : ""} ({s.mode})</option>)}
          </select>
        </label>
        <label className="text-sm">Size
          <select className="mt-1 w-full rounded-md border bg-background p-2" value={size} onChange={(e) => setSize(e.target.value as ContainerSize)}>
            {Object.keys(CONTAINER_SIZES).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <div className="space-y-2">
          <Meter label="Volume (incl. selection)" used={sum(right, "cbm") + sum(pickedRows, "cbm")} cap={cap.cbm} unit="CBM" />
          <Meter label="Weight (incl. selection)" used={sum(right, "weight_kg") + sum(pickedRows, "weight_kg")} cap={cap.kg} unit="KG" />
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_auto_1fr]">
        <Card className="overflow-hidden">
          <div className="space-y-2 border-b p-3">
            <div className="flex items-center justify-between"><h2 className="font-display font-bold text-brand-navy">China warehouse · {left.length}</h2>
              <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setPick(new Set(left.map((p) => p.id)))}>Select all</Button><Button size="sm" variant="ghost" onClick={() => setPick(new Set())}>Clear</Button></div></div>
            <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Supplier tracking, ND#### mark, description" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          </div>
          <PkgTable rows={left} sel={pick} toggle={flip(pick, setPick)} empty={warehouse.isPending ? "Loading…" : "No cargo waiting."} />
        </Card>

        <div className="flex flex-row justify-center gap-2 xl:flex-col">
          <Button disabled={!shipmentId || !pick.size || load.isPending || loaded.isPending || sum(right, "cbm") + sum(pickedRows, "cbm") > cap.cbm || sum(right, "weight_kg") + sum(pickedRows, "weight_kg") > cap.kg} onClick={() => load.mutate()}>{load.isPending ? "Loading…" : "Load"} {pick.size || ""} <ArrowRight className="ml-1 h-4 w-4" /></Button>
          <Button variant="outline" disabled={!drop.size || unload.isPending} onClick={() => unload.mutate()}><ArrowLeft className="mr-1 h-4 w-4" /> Unload {drop.size || ""}</Button>
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3"><h2 className="font-display font-bold text-brand-navy">Container · {right.length} parcels · {sum(right, "cbm").toFixed(2)} CBM</h2>
            <Button size="sm" variant="outline" disabled={!currentShipment || !right.length} onClick={downloadManifest}><Download className="mr-1 h-4 w-4" /> Customs manifest</Button></div>
          {unmatchedCount(right) > 0 && <p className="border-b bg-brand-orange/10 p-2 text-xs text-brand-navy">{unmatchedCount(right)} parcel(s) have no customer. They will show as "Pending claim" on the manifest and won't be billed until assigned.</p>}
          <PkgTable rows={right} sel={drop} toggle={flip(drop, setDrop)} empty={shipmentId ? "Container is empty." : "Choose a container above."} />
        </Card>
      </div>
    </div>
  );
}
