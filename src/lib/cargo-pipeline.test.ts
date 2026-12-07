import { describe, expect, it } from "bun:test";
import { countByStage, outstandingUsd, stageOf } from "./cargo-pipeline";

describe("cargo pipeline", () => {
  it("maps statuses to stages", () => {
    expect(stageOf("weighed")).toBe("china");
    expect(stageOf("in_transit")).toBe("on_water");
    expect(stageOf("ready_delivery")).toBe("ghana");
    expect(stageOf("lost")).toBe("issue");
  });
  it("counts stages", () => {
    const c = countByStage([{ status: "received" }, { status: "loaded" }, { status: "received" }]);
    expect(c.china).toBe(2);
    expect(c.loaded).toBe(1);
  });
  it("outstanding ignores drafts and void invoices", () => {
    expect(
      outstandingUsd([
        { total: 100, amount_paid: 40, status: "issued" },
        { total: 500, amount_paid: 0, status: "draft" },
        { total: 50, amount_paid: 0, status: "void" },
        { total: 20, amount_paid: 30, status: "paid" },
      ]),
    ).toBe(60);
  });
});
