import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  dateKey,
  intakeTotals,
  monthGrid,
  monthlyCounts,
  periodRange,
  type IntakePeriod,
  type IntakeRow,
} from "@/lib/ops-home";

interface CalendarItem {
  date: string;
  title: string;
  detail: string;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function DotCalendar({ title, items, emptyText }: { title: string; items: CalendarItem[]; emptyText: string }) {
  const today = dateKey(new Date());
  const [view, setView] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const grid = useMemo(() => monthGrid(view.y, view.m), [view]);
  const byDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) map.set(it.date, [...(map.get(it.date) ?? []), it]);
    return map;
  }, [items]);
  const shift = (by: number) => {
    const d = new Date(view.y, view.m + by, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };
  const dayItems = byDate.get(selected) ?? [];
  const monthLabel = new Date(view.y, view.m, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <Card className="min-w-0 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-brand-navy">{title}</h2>
        <div className="flex items-center gap-1 text-sm">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="rounded p-1 hover:bg-muted">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-28 text-center font-semibold tabular-nums">{monthLabel}</span>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="rounded p-1 hover:bg-muted">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
          {WEEKDAYS.map((d) => (
            <div key={d} className="pb-1 text-xs font-semibold text-muted-foreground">{d}</div>
          ))}
          {grid.map((key, i) =>
            key ? (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                aria-label={`${key}${byDate.has(key) ? `, ${byDate.get(key)!.length} container(s)` : ""}`}
                aria-pressed={selected === key}
                className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full tabular-nums transition ${
                  selected === key
                    ? "bg-brand-navy text-white"
                    : key === today
                      ? "bg-brand-orange/15 font-bold text-brand-orange"
                      : "hover:bg-muted"
                }`}
              >
                {Number(key.slice(8))}
                {byDate.has(key) && (
                  <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selected === key ? "bg-white" : "bg-brand-orange"}`} />
                )}
              </button>
            ) : (
              <div key={`pad-${i}`} />
            ),
          )}
        </div>
        <div className="min-w-0 rounded-lg bg-muted/40 p-3 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {new Date(`${selected}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
          </div>
          {dayItems.length === 0 ? (
            <p className="mt-3 text-muted-foreground">{emptyText}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {dayItems.map((it, i) => (
                <li key={`${it.title}-${i}`} className="min-w-0">
                  <Link to="/shipments" className="block truncate font-semibold text-brand-navy hover:text-brand-orange">
                    {it.title}
                  </Link>
                  <div className="truncate text-xs text-muted-foreground">{it.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

const PERIODS: { key: IntakePeriod; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "thisMonth", label: "This month" },
  { key: "lastMonth", label: "Last month" },
];

const num = (v: number, digits = 0) =>
  v.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function IntakeStats() {
  const [period, setPeriod] = useState<IntakePeriod>("today");
  const intake = useQuery({
    queryKey: ["home-intake"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const now = new Date();
      const since = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const rows: IntakeRow[] = [];
      const pageSize = 1000;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase
          .from("packages")
          .select("warehouse_code, received_at, pieces, weight_kg, cbm")
          .gte("received_at", since)
          .order("id")
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        rows.push(...(data ?? []));
        if ((data?.length ?? 0) < pageSize) break;
      }
      const { data: wh } = await supabase.from("warehouses").select("code, name");
      return { rows, names: Object.fromEntries((wh ?? []).map((w) => [w.code, w.name])) as Record<string, string> };
    },
  });
  const totals = useMemo(() => {
    if (!intake.data) return [];
    const [from, to] = periodRange(period, new Date());
    return intakeTotals(intake.data.rows, from, to);
  }, [intake.data, period]);
  const sum = totals.reduce(
    (a, t) => ({ parcels: a.parcels + t.parcels, pcs: a.pcs + t.pcs, kgs: a.kgs + t.kgs, cbm: a.cbm + t.cbm }),
    { parcels: 0, pcs: 0, kgs: 0, cbm: 0 },
  );

  return (
    <Card className="min-w-0 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-brand-navy">Warehouse intake</h2>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Intake period">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                period === p.key ? "bg-brand-navy text-white" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {intake.isError ? (
        <p role="alert" className="mt-4 text-sm text-destructive">Intake figures could not be loaded. Please refresh the page.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <th className="py-2 text-left font-semibold">Receiving warehouse</th>
                <th className="py-2 text-right font-semibold">Parcels</th>
                <th className="py-2 text-right font-semibold">Total PCS</th>
                <th className="py-2 text-right font-semibold">Total KGS</th>
                <th className="py-2 text-right font-semibold">Total CBM</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {totals.map((t) => (
                <tr key={t.warehouse} className="border-b last:border-0">
                  <td className="py-2">{intake.data?.names[t.warehouse] ?? t.warehouse}</td>
                  <td className="py-2 text-right">{num(t.parcels)}</td>
                  <td className="py-2 text-right">{num(t.pcs)}</td>
                  <td className="py-2 text-right">{num(t.kgs, 1)}</td>
                  <td className="py-2 text-right">{num(t.cbm, 3)}</td>
                </tr>
              ))}
              {totals.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    {intake.isLoading ? "Loading…" : "No parcels received in this period."}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="tabular-nums">
              <tr className="border-t-2 font-bold text-brand-navy">
                <td className="py-2">Total</td>
                <td className="py-2 text-right">{num(sum.parcels)}</td>
                <td className="py-2 text-right">{num(sum.pcs)}</td>
                <td className="py-2 text-right">{num(sum.kgs, 1)}</td>
                <td className="py-2 text-right">{num(sum.cbm, 3)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}

export function OpsHomePanels({ showIntake }: { showIntake: boolean }) {
  const shipments = useQuery({
    queryKey: ["home-shipments"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("id, code, container_no, vessel_or_flight, etd, eta, actual_departure, total_cbm, status")
        .neq("status", "cancelled")
        .order("id")
        .limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows = shipments.data ?? [];
  const describe = (s: (typeof rows)[number]) =>
    [s.vessel_or_flight, `${num(Number(s.total_cbm ?? 0), 2)} CBM`, s.status.replace(/_/g, " ")].filter(Boolean).join(" · ");
  const title = (s: (typeof rows)[number]) => (s.container_no ? `${s.code} · ${s.container_no}` : s.code);
  const loading: CalendarItem[] = rows.flatMap((s) => {
    const date = s.actual_departure ?? s.etd;
    return date ? [{ date, title: title(s), detail: describe(s) }] : [];
  });
  const arrivals: CalendarItem[] = rows.flatMap((s) => (s.eta ? [{ date: s.eta, title: title(s), detail: describe(s) }] : []));
  const curve = useMemo(
    () => monthlyCounts(rows.map((s) => s.actual_departure ?? s.etd), new Date()),
    [rows],
  );

  return (
    <section className="mb-8 grid gap-4 xl:grid-cols-2" aria-label="Loading, arrivals and intake">
      {shipments.isError && (
        <p role="alert" className="text-sm text-destructive xl:col-span-2">Containers could not be loaded. Please refresh the page.</p>
      )}
      <DotCalendar title="Loading / departure dates" items={loading} emptyText="No container leaves on this day." />
      <DotCalendar title="Arrival dates (ETA)" items={arrivals} emptyText="No container is due on this day." />
      {showIntake && <IntakeStats />}
      <Card className={`min-w-0 p-5 ${showIntake ? "" : "xl:col-span-2"}`}>
        <h2 className="font-display text-base font-bold text-brand-navy">Containers per month</h2>
        <p className="text-xs text-muted-foreground">Counted in the month each container leaves.</p>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={curve} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="containers" name="Containers" stroke="#1E7FD1" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </section>
  );
}
