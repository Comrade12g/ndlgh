import { describe, expect, test } from "bun:test";
import { intakeTotals, monthGrid, monthlyCounts, periodRange } from "./ops-home";

describe("staff home calculations", () => {
  test("December 2026 starts on a Tuesday in a Monday-first grid", () => {
    const grid = monthGrid(2026, 11);
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe("2026-12-01");
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean).length).toBe(31);
  });

  test("last month range covers the whole previous month", () => {
    expect(periodRange("lastMonth", new Date(2026, 11, 21))).toEqual(["2026-11-01", "2026-11-30"]);
    expect(periodRange("yesterday", new Date(2026, 11, 1))).toEqual(["2026-11-30", "2026-11-30"]);
  });

  test("intake totals sum pieces, weight and volume per warehouse inside the period", () => {
    const at = (d: number) => new Date(2026, 11, d, 10).toISOString();
    const totals = intakeTotals(
      [
        { warehouse_code: "CN", received_at: at(21), pieces: 2, weight_kg: 10, cbm: 0.5 },
        { warehouse_code: "CN", received_at: at(21), pieces: 3, weight_kg: 5, cbm: 0.25 },
        { warehouse_code: "YW", received_at: at(21), pieces: 1, weight_kg: 1, cbm: 0.1 },
        { warehouse_code: "CN", received_at: at(20), pieces: 9, weight_kg: 9, cbm: 9 },
        { warehouse_code: "CN", received_at: null, pieces: 9, weight_kg: 9, cbm: 9 },
      ],
      "2026-12-21",
      "2026-12-21",
    );
    expect(totals).toEqual([
      { warehouse: "CN", parcels: 2, pcs: 5, kgs: 15, cbm: 0.75 },
      { warehouse: "YW", parcels: 1, pcs: 1, kgs: 1, cbm: 0.1 },
    ]);
  });

  test("monthly container curve counts each container in its month", () => {
    const counts = monthlyCounts(["2026-12-02", "2026-12-16", "2026-10-05", null, "2025-01-01"], new Date(2026, 11, 21), 3);
    expect(counts.map((c) => [c.month, c.containers])).toEqual([["2026-10", 1], ["2026-11", 0], ["2026-12", 2]]);
  });
});
