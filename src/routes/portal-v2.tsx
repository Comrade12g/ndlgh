import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LogoLockup } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge, statusTone } from "@/components/ops/PageHeader";
import { PortalVoyages } from "@/components/portal/PortalVoyages";
import { ContainerBookings } from "@/components/portal/ContainerBookings";
import { CustomerTrackingCard, type CustomerShipment } from "@/components/tracking/CustomerTrackingCard";
import { customerMark, buildSupplierText } from "@/lib/warehouse-mark";
import { downloadStoredInvoice } from "@/lib/invoice-download";
import { printReceipt } from "@/lib/print-receipt";
import { stageOf, countByStage, outstandingUsd, STAGE_LABEL, STAGE_ORDER } from "@/lib/cargo-pipeline";
import { Copy, Home, MapPin, Package, Ship, Receipt, Settings, LogOut, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

const TABS = [
  { id: "home", label: "Overview", icon: Home },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "cargo", label: "My cargo", icon: Package },
  { id: "voyages", label: "Voyages", icon: Ship },
  { id: "billing", label: "Billing", icon: Receipt },
] as const;
type TabId = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/portal-v2")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s["tab"] === "string" ? { tab: s["tab"] } : {},
  head: () => ({
    meta: [
      { title: "Customer portal (preview) — NDL Cargo Ghana" },
      { name: "description", content: "New NDL importer hub: addresses, cargo, voyages and billing." },
      { property: "og:title", content: "Customer portal (preview) — NDL Cargo Ghana" },
      { property: "og:description", content: "New NDL importer hub: addresses, cargo, voyages and billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { mode: "signin" } });
    const { data: prof } = await supabase.from("profiles").select("must_change_password").eq("id", data.user.id).maybeSingle();
    if (prof?.must_change_password) throw redirect({ to: "/change-password" });
    return { userId: data.user.id, email: data.user.email ?? "" };
  },
  component: PortalV2,
});

function usePortalData(userId: string) {
  // Explicit customer_id filters keep staff accounts limited to their own records here.
  const profile = useQuery({
    queryKey: ["v2-profile", userId],
    queryFn: async () => (await supabase.from("profiles").select("full_name, phone, shipping_mark").eq("id", userId).maybeSingle()).data,
  });
  const packages = useQuery({
    queryKey: ["v2-packages", userId],
    queryFn: async () =>
      (await supabase
        .from("packages")
        .select("id, tracking_code, external_tracking, description, status, pieces, weight_kg, cbm, received_at")
        .eq("customer_id", userId)
        .order("received_at", { ascending: false })
        .limit(500)).data ?? [],
  });
  const invoices = useQuery({
    queryKey: ["v2-invoices", userId],
    queryFn: async () =>
      (await supabase
        .from("invoices")
        .select("id, number, currency, total, amount_paid, status, due_date, issue_date")
        .eq("is_consolidated", false)
        .eq("customer_id", userId)
        .not("status", "in", "(draft,void)")
        .order("issue_date", { ascending: false })).data ?? [],
  });
  const payments = useQuery({
    queryKey: ["v2-payments", userId],
    queryFn: async () =>
      (await supabase
        .from("payments")
        .select("id, amount, currency, method, reference, received_at, invoices(number)")
        .eq("customer_id", userId)
        .order("received_at", { ascending: false })
        .limit(50)).data ?? [],
  });
  return { profile, packages, invoices, payments };
}

function PortalV2() {
  const { userId, email } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const tab: TabId = (TABS.find((t) => t.id === search.tab)?.id ?? "home");
  const { profile, packages, invoices, payments } = usePortalData(userId);
  const p = profile.data;

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen bg-muted/30 pb-20 md:pb-0">
      <div className="bg-brand-orange px-4 py-1.5 text-center text-xs font-semibold text-white">
        <FlaskConical className="mr-1 inline h-3 w-3" /> Preview of the new portal — your current portal is unchanged.{" "}
        <Link to="/portal" className="underline">Back to current portal</Link>
      </div>
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/"><LogoLockup compact /></Link>
          <nav className="hidden gap-1 md:flex">
            {TABS.map((t) => (
              <Link key={t.id} to="/portal-v2" search={{ tab: t.id }}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${tab === t.id ? "bg-brand-navy text-white" : "text-muted-foreground hover:bg-muted"}`}>
                <t.icon className="h-4 w-4" /> {t.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden text-right lg:block">
              <div className="text-sm font-semibold text-brand-navy">{p?.full_name ?? email}</div>
              <div className="font-mono text-xs text-brand-orange">{p?.shipping_mark}</div>
            </div>
            <Button variant="ghost" size="icon" asChild aria-label="Settings"><Link to="/account"><Settings className="h-4 w-4" /></Link></Button>
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === "home" && <Overview mark={p?.shipping_mark ?? null} name={p?.full_name ?? null} pkgs={packages.data ?? []} invoices={invoices.data ?? []} />}
        {tab === "addresses" && <Addresses mark={p?.shipping_mark ?? null} name={p?.full_name ?? null} />}
        {tab === "cargo" && <Cargo pkgs={packages.data ?? []} loading={packages.isPending} />}
        {tab === "voyages" && (<><PortalVoyages /><ContainerBookings /></>)}
        {tab === "billing" && <Billing invoices={invoices.data ?? []} payments={payments.data ?? []} name={p?.full_name ?? "Customer"} mark={p?.shipping_mark ?? null} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
        {TABS.map((t) => (
          <Link key={t.id} to="/portal-v2" search={{ tab: t.id }}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${tab === t.id ? "text-brand-orange" : "text-muted-foreground"}`}>
            <t.icon className="h-5 w-5" /> {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function copy(text: string) {
  navigator.clipboard.writeText(text);
  toast.success("Copied");
}

type Pkg = { id: string; tracking_code: string; external_tracking: string | null; description: string | null; status: string; pieces: number; weight_kg: number; cbm: number | null; received_at: string | null };
type Inv = { id: string; number: string | null; currency: string; total: number; amount_paid: number; status: string; due_date: string | null; issue_date: string | null };

function Overview({ mark, name, pkgs, invoices }: { mark: string | null; name: string | null; pkgs: Pkg[]; invoices: Inv[] }) {
  const counts = countByStage(pkgs);
  const due = outstandingUsd(invoices);
  const { data: tracking } = useQuery({
    queryKey: ["v2-tracking"],
    queryFn: async () => ((await supabase.rpc("get_my_ocean_shipments")).data ?? []) as CustomerShipment[],
  });
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-0 bg-linear-to-br from-brand-navy to-brand-sky p-6 text-white">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <div className="text-sm text-white/80">Welcome{name ? `, ${name}` : ""}</div>
            <div className="text-xs uppercase tracking-widest text-white/60">Your shipping mark</div>
            <div className="font-mono text-3xl font-extrabold md:text-4xl">{mark ?? "…"}</div>
          </div>
          {mark && <Button onClick={() => copy(mark)} className="shrink-0 bg-brand-orange hover:bg-brand-orange/90"><Copy className="mr-2 h-4 w-4" />Copy</Button>}
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {(["china", "loaded", "on_water", "ghana"] as const).map((s) => (
          <Link key={s} to="/portal-v2" search={{ tab: "cargo" }}>
            <Card className="p-4 transition hover:border-brand-orange">
              <div className="text-xs text-muted-foreground">{STAGE_LABEL[s]}</div>
              <div className="font-display text-2xl font-extrabold text-brand-navy">{counts[s]}</div>
            </Card>
          </Link>
        ))}
        <Link to="/portal-v2" search={{ tab: "billing" }} className="col-span-2 md:col-span-1">
          <Card className={`p-4 ${due > 0 ? "border-brand-orange bg-brand-orange/5" : ""}`}>
            <div className="text-xs text-muted-foreground">Balance due</div>
            <div className="font-display text-2xl font-extrabold text-brand-navy">USD {due.toFixed(2)}</div>
          </Card>
        </Link>
      </div>
      {!pkgs.length && (
        <Card className="border-dashed p-6 text-center">
          <div className="font-display text-lg font-bold text-brand-navy">Ready for your first shipment?</div>
          <p className="mt-1 text-sm text-muted-foreground">Send our China warehouse address and your mark to your supplier.</p>
          <Button asChild className="mt-4 bg-brand-orange hover:bg-brand-orange/90"><Link to="/portal-v2" search={{ tab: "addresses" }}>Get warehouse address</Link></Button>
        </Card>
      )}
      {!!tracking?.length && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold text-brand-navy">Live tracking</h2>
          <div className="grid gap-4">{tracking.map((s) => <CustomerTrackingCard key={s.ndl_reference} s={s} />)}</div>
        </section>
      )}
    </div>
  );
}

function Addresses({ mark, name }: { mark: string | null; name: string | null }) {
  const { data: warehouses } = useQuery({
    queryKey: ["warehouses"],
    queryFn: async () =>
      (await supabase
        .from("warehouses")
        .select("code, name, name_local, country, city, mark_prefix, address, address_local, receiving_hours, phones, notes, sort_order")
        .order("sort_order").order("code")).data ?? [],
  });
  const [mode, setMode] = useState<"sea" | "air">("sea");
  const list = (warehouses ?? []).filter((w) => w.code !== "GH" && (w.code === "WP") === (mode === "air"));
  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border bg-card p-1">
        {(["sea", "air"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold ${mode === m ? "bg-brand-navy text-white" : "text-muted-foreground"}`}>
            {m === "sea" ? "🚢 Sea freight" : "✈ Air cargo"}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((w) => {
          const base = customerMark(w.mark_prefix, mark);
          const m = w.code === "WP" && base ? `【WPL-${base}】` : base;
          const ready = Boolean(w.mark_prefix && (w.address || w.address_local));
          return (
            <Card key={w.code} className="p-5">
              <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-bold text-brand-navy">{w.name}</div>
                  {w.name_local && <div className="text-sm text-muted-foreground">{w.name_local}</div>}
                </div>
                <span className="h-fit shrink-0 rounded-md bg-brand-orange/10 px-2 py-0.5 text-xs font-semibold uppercase text-brand-orange">{w.city ?? w.country}</span>
              </div>
              {!ready ? <p className="text-sm text-muted-foreground">Not available</p> : (
                <>
                  {m && <div className="mb-3 rounded-lg border border-dashed border-brand-orange/40 bg-brand-orange/5 p-3 font-mono text-lg font-extrabold text-brand-navy">{m}</div>}
                  <div className="space-y-1 text-sm text-muted-foreground">
                    {w.address_local && <div className="whitespace-pre-line text-foreground">{w.address_local}</div>}
                    {w.address && <div className="whitespace-pre-line">{w.address}</div>}
                    {w.receiving_hours && <div>Hours: {w.receiving_hours}</div>}
                    {w.phones && <div>Tel: {w.phones}</div>}
                    {w.notes && <div className="rounded-md bg-muted p-2 text-xs">⚠️ {w.notes}</div>}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {m && <Button size="sm" variant="outline" onClick={() => copy(m)}><Copy className="mr-2 h-4 w-4" />Copy mark</Button>}
                    <Button size="sm" className="bg-brand-navy hover:bg-brand-navy/90" onClick={() => copy(buildSupplierText(w, mark, name))}><Copy className="mr-2 h-4 w-4" />Copy for supplier</Button>
                  </div>
                </>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Cargo({ pkgs, loading }: { pkgs: Pkg[]; loading: boolean }) {
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<string>("all");
  const counts = countByStage(pkgs);
  const needle = q.trim().toLowerCase();
  const rows = pkgs.filter((p) => {
    if (stage !== "all" && stageOf(p.status) !== stage) return false;
    if (!needle) return true;
    return [p.external_tracking, p.tracking_code, p.description].some((v) => v?.toLowerCase().includes(needle));
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["all", ...STAGE_ORDER].map((s) => (
          <button key={s} type="button" onClick={() => setStage(s)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${stage === s ? "border-brand-navy bg-brand-navy text-white" : "bg-card text-muted-foreground"}`}>
            {s === "all" ? `All (${pkgs.length})` : `${STAGE_LABEL[s as keyof typeof STAGE_LABEL]} (${counts[s as keyof typeof counts]})`}
          </button>
        ))}
      </div>
      <Input placeholder="Search supplier tracking number or description" value={q} onChange={(e) => setQ(e.target.value)} />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
            <tr><th className="p-3">Supplier tracking</th><th className="p-3">Description</th><th className="p-3 text-right">Pcs</th><th className="p-3 text-right">KG</th><th className="p-3 text-right">CBM</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Loading…</td></tr>}
            {!loading && !rows.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No cargo found.</td></tr>}
            {rows.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3 font-mono text-xs font-semibold text-brand-navy">{p.external_tracking || p.tracking_code}</td>
                <td className="p-3">{p.description ?? "—"}</td>
                <td className="p-3 text-right">{p.pieces}</td>
                <td className="p-3 text-right">{Number(p.weight_kg).toFixed(1)}</td>
                <td className="p-3 text-right">{p.cbm != null ? Number(p.cbm).toFixed(3) : "—"}</td>
                <td className="p-3"><StatusBadge tone={statusTone(p.status)}>{p.status.replace("_", " ")}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

type Pay = { id: string; amount: number; currency: string; method: string; reference: string | null; received_at: string; invoices: { number: string | null } | null };

function Billing({ invoices, payments, name, mark }: { invoices: Inv[]; payments: Pay[]; name: string; mark: string | null }) {
  const due = outstandingUsd(invoices);
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Card className="p-5">
        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end">
          <h2 className="font-display text-lg font-bold text-brand-navy">Invoices</h2>
          <div className="text-right text-sm">Balance due <span className="font-bold text-brand-navy">USD {due.toFixed(2)}</span></div>
        </div>
        {!invoices.length ? <p className="text-sm text-muted-foreground">Invoices appear here once issued by our team.</p> : invoices.map((inv) => {
          const bal = Math.max(0, Number(inv.total) - Number(inv.amount_paid));
          return (
            <div key={inv.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b py-3 last:border-b-0">
              <div className="min-w-0">
                <div className="font-mono text-sm font-semibold text-brand-navy">{inv.number}</div>
                <div className="text-xs text-muted-foreground">USD {Number(inv.total).toFixed(2)} · balance USD {bal.toFixed(2)}{inv.due_date ? ` · due ${inv.due_date}` : ""}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge tone={statusTone(inv.status)}>{inv.status}</StatusBadge>
                <Button size="sm" variant="outline" onClick={() => downloadStoredInvoice(inv.id).catch(() => toast.error("Could not download invoice"))}>PDF</Button>
              </div>
            </div>
          );
        })}
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-display text-lg font-bold text-brand-navy">Receipts</h2>
        {!payments.length ? <p className="text-sm text-muted-foreground">No payments yet.</p> : payments.map((pm) => (
          <div key={pm.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b py-2 text-sm last:border-b-0">
            <span className="min-w-0 truncate">{new Date(pm.received_at).toLocaleDateString()} · {pm.currency} {Number(pm.amount).toFixed(2)}</span>
            <Button size="sm" variant="outline" onClick={() => printReceipt({
              receiptNo: `RCT-${pm.id.slice(0, 8).toUpperCase()}`,
              date: new Date(pm.received_at).toLocaleString(),
              customerName: name, mark, method: pm.method, reference: pm.reference,
              lines: [{ invoice: pm.invoices?.number ?? "Payment", amount: Number(pm.amount), currency: pm.currency }],
            })}>Receipt</Button>
          </div>
        ))}
      </Card>
    </div>
  );
}
