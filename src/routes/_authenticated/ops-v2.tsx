import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader, StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { countByStage, STAGE_LABEL, STAGE_ORDER, stageOf } from "@/lib/cargo-pipeline";
import { FlaskConical, PackagePlus, Ship, Wallet, Receipt, Truck, Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/ops-v2")({
  head: () => ({ meta: [{ title: "Ops cockpit (preview) — NDL" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: OpsCockpit,
});

const ACTIONS = [
  { to: "/v2-loading", label: "Loading workbench", hint: "Split-screen loading", icon: Ship },
  { to: "/packages", label: "Receive cargo", hint: "Intake & labels", icon: PackagePlus },
  { to: "/shipments", label: "Load container", hint: "Manifest & voyages", icon: Ship },
  { to: "/invoices", label: "Review drafts", hint: "Issue USD invoices", icon: Receipt },
  { to: "/counter", label: "Front counter", hint: "Payments & release", icon: Wallet },
  { to: "/deliveries", label: "Deliveries", hint: "Last mile", icon: Truck },
] as const;

function OpsCockpit() {
  const [q, setQ] = useState("");
  const pkgs = useQuery({
    queryKey: ["ops-v2-packages"],
    queryFn: async () => {
      const rows: { id: string; status: string; cbm: number; external_tracking: string | null; tracking_code: string; description: string | null; received_at: string | null; shipping_mark: string | null }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from("packages")
          .select("id, status, cbm, external_tracking, tracking_code, description, received_at, shipping_mark")
          .order("received_at", { ascending: false })
          .range(from, from + 999);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    },
  });
  const drafts = useQuery({
    queryKey: ["ops-v2-invoices"],
    queryFn: async () => {
      const { data } = await supabase.from("invoices").select("id, status, total, amount_paid").eq("is_consolidated", false).not("status", "eq", "void");
      return data ?? [];
    },
  });
  const all = pkgs.data ?? [];
  const counts = countByStage(all);
  const cbm = (s: string) => all.filter((p) => stageOf(p.status) === s).reduce((t, p) => t + Number(p.cbm ?? 0), 0);
  const inv = drafts.data ?? [];
  const draftCount = inv.filter((i) => i.status === "draft").length;
  const unpaid = inv.filter((i) => i.status !== "draft" && Number(i.total) - Number(i.amount_paid) > 0.009);
  const unpaidUsd = unpaid.reduce((t, i) => t + Number(i.total) - Number(i.amount_paid), 0);
  const needle = q.trim().toLowerCase();
  const hits = needle.length < 3 ? [] : all.filter((p) => [p.external_tracking, p.tracking_code, p.shipping_mark, p.description].some((v) => v?.toLowerCase().includes(needle))).slice(0, 25);

  return (
    <div className="p-4 md:p-8">
      <div className="mb-4 rounded-lg bg-brand-orange/10 px-4 py-2 text-sm text-brand-orange">
        <FlaskConical className="mr-1 inline h-4 w-4" /> Preview of the new operations cockpit. All existing screens keep working.
      </div>
      <PageHeader eyebrow="Operations" title="Cargo cockpit" description="Every parcel, from China warehouse to collection, in one pipeline." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGE_ORDER.map((s) => (
          <Card key={s} className={`p-4 ${s === "issue" && counts[s] ? "border-destructive" : ""}`}>
            <div className="text-xs text-muted-foreground">{STAGE_LABEL[s]}</div>
            <div className="font-display text-2xl font-extrabold text-brand-navy">{pkgs.isPending ? "…" : counts[s]}</div>
            <div className="text-xs text-muted-foreground">{cbm(s).toFixed(2)} CBM</div>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Card className="p-4"><div className="text-xs text-muted-foreground">Draft invoices waiting for review</div><div className="font-display text-2xl font-extrabold text-brand-navy">{draftCount}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Issued invoices unpaid</div><div className="font-display text-2xl font-extrabold text-brand-navy">{unpaid.length} · USD {unpaidUsd.toFixed(2)}</div></Card>
      </div>

      <h2 className="mt-8 mb-3 font-display text-lg font-bold text-brand-navy">Workstations</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {ACTIONS.map((a) => (
          <Link key={a.to} to={a.to}>
            <Card className="h-full p-4 transition hover:border-brand-orange">
              <a.icon className="mb-2 h-6 w-6 text-brand-orange" />
              <div className="font-semibold text-brand-navy">{a.label}</div>
              <div className="text-xs text-muted-foreground">{a.hint}</div>
            </Card>
          </Link>
        ))}
      </div>

      <h2 className="mt-8 mb-3 font-display text-lg font-bold text-brand-navy">Find a parcel</h2>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Supplier tracking, ND#### mark or description (3+ characters)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {needle.length >= 3 && (
        <Card className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Supplier tracking</th><th className="p-3">Mark</th><th className="p-3">Description</th><th className="p-3 text-right">CBM</th><th className="p-3">Status</th></tr></thead>
            <tbody>
              {!hits.length && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">No match.</td></tr>}
              {hits.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="p-3 font-mono text-xs font-semibold text-brand-navy">{p.external_tracking || p.tracking_code}</td>
                  <td className="p-3 font-mono text-xs">{p.shipping_mark ?? "—"}</td>
                  <td className="p-3">{p.description ?? "—"}</td>
                  <td className="p-3 text-right">{Number(p.cbm ?? 0).toFixed(3)}</td>
                  <td className="p-3"><StatusBadge tone={statusTone(p.status)}>{p.status.replace("_", " ")}</StatusBadge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
