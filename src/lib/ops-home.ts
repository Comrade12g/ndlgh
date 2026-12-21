// Pure helpers for the staff home page: calendars, intake totals and the
// monthly container curve. All date keys are local "YYYY-MM-DD" strings.

export function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Monday-first grid of date keys for a month; null pads the first/last week. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(dateKey(new Date(year, month, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export type IntakePeriod = "today" | "yesterday" | "thisMonth" | "lastMonth";

/** Inclusive [from, to] date keys for a period, relative to `now`. */
export function periodRange(period: IntakePeriod, now: Date): [string, string] {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === "today") return [dateKey(now), dateKey(now)];
  if (period === "yesterday") {
    const d = new Date(y, m, now.getDate() - 1);
    return [dateKey(d), dateKey(d)];
  }
  if (period === "thisMonth") return [dateKey(new Date(y, m, 1)), dateKey(new Date(y, m + 1, 0))];
  return [dateKey(new Date(y, m - 1, 1)), dateKey(new Date(y, m, 0))];
}

export interface IntakeRow {
  warehouse_code: string | null;
  received_at: string | null;
  pieces: number | null;
  weight_kg: number | null;
  cbm: number | null;
}

export interface IntakeTotal {
  warehouse: string;
  parcels: number;
  pcs: number;
  kgs: number;
  cbm: number;
}

/** Totals per receiving warehouse for parcels received inside [from, to]. */
export function intakeTotals(rows: IntakeRow[], from: string, to: string): IntakeTotal[] {
  const map = new Map<string, IntakeTotal>();
  for (const r of rows) {
    if (!r.received_at) continue;
    const key = dateKey(new Date(r.received_at));
    if (key < from || key > to) continue;
    const warehouse = r.warehouse_code ?? "—";
    const t = map.get(warehouse) ?? { warehouse, parcels: 0, pcs: 0, kgs: 0, cbm: 0 };
    t.parcels += 1;
    t.pcs += Number(r.pieces ?? 0);
    t.kgs += Number(r.weight_kg ?? 0);
    t.cbm += Number(r.cbm ?? 0);
    map.set(warehouse, t);
  }
  return [...map.values()].sort((a, b) => a.warehouse.localeCompare(b.warehouse));
}

/** Container count per month for the last `months` months ending at `now`. */
export function monthlyCounts(dates: (string | null)[], now: Date, months = 10) {
  const out: { month: string; label: string; containers: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      month: dateKey(d).slice(0, 7),
      label: d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      containers: 0,
    });
  }
  for (const date of dates) {
    const hit = date ? out.find((o) => o.month === date.slice(0, 7)) : undefined;
    if (hit) hit.containers += 1;
  }
  return out;
}
