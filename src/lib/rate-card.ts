export type RateUnit = "CBM" | "TON" | "UNIT";

export type RateCardLine = {
  id: string;
  section: string;
  name: string;
  description: string | null;
  unit: RateUnit;
  price: number;
  sort_order: number;
  active: boolean;
};

export const RATE_UNITS: RateUnit[] = ["CBM", "TON", "UNIT"];

export const RATE_UNIT_LABEL: Record<RateUnit, string> = { CBM: "CBM", TON: "ton", UNIT: "unit" };

export type Measures = { cbm: number; weightKg: number; pieces: number };

const round = (n: number, dp: number) => Math.round((n + Number.EPSILON) * 10 ** dp) / 10 ** dp;

/**
 * Quantity a rate is multiplied by. Uses the real measured figures:
 * no minimum volume is applied; accounting adjusts drafts by hand.
 * Must match price_package_line in the database.
 */
export function chargeQty(unit: RateUnit, m: Measures): number {
  if (unit === "UNIT") return Math.max(0, m.pieces || 0);
  if (unit === "TON") return round(Math.max(0, m.weightKg || 0) / 1000, 3);
  return Math.max(0, m.cbm || 0);
}

export function lineAmount(unit: RateUnit, rate: number, m: Measures): number {
  return round((rate || 0) * chargeQty(unit, m), 2);
}

export function groupBySection(lines: RateCardLine[]): { section: string; lines: RateCardLine[] }[] {
  const out: { section: string; lines: RateCardLine[] }[] = [];
  for (const line of [...lines].sort((a, b) => a.sort_order - b.sort_order)) {
    const g = out.find((x) => x.section === line.section);
    if (g) g.lines.push(line);
    else out.push({ section: line.section, lines: [line] });
  }
  return out;
}
