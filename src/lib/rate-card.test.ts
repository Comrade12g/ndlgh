import { describe, it, expect } from "bun:test";
import { chargeQty, groupBySection, lineAmount, type RateCardLine } from "./rate-card";

describe("rate card charges", () => {
  it("bills the real volume, with no automatic 0.1 CBM minimum", () => {
    expect(chargeQty("CBM", { cbm: 0.05, weightKg: 4, pieces: 1 })).toBe(0.05);
    expect(lineAmount("CBM", 285, { cbm: 0.05, weightKg: 4, pieces: 1 })).toBe(14.25);
  });
  it("charges per-unit items by pieces", () => {
    expect(lineAmount("UNIT", 18, { cbm: 0.02, weightKg: 1, pieces: 3 })).toBe(54);
  });
  it("charges very heavy goods per ton of weight", () => {
    expect(lineAmount("TON", 285, { cbm: 1, weightKg: 1200, pieces: 1 })).toBe(342);
  });
  it("groups lines by section in card order", () => {
    const l = (name: string, section: string, sort_order: number): RateCardLine => ({ id: name, section, name, description: null, unit: "CBM", price: 1, sort_order, active: true });
    const groups = groupBySection([l("b", "Special", 30), l("a", "Standard", 10), l("c", "Standard", 20)]);
    expect(groups.map((g) => g.section)).toEqual(["Standard", "Special"]);
    expect(groups[0]?.lines.map((x) => x.name)).toEqual(["a", "c"]);
  });
});
