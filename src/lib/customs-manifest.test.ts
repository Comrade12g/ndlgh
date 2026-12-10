import { describe, expect, it } from "bun:test";
import { customsManifestCsv, unmatchedCount } from "./customs-manifest";

const parcels = [
  { shipping_mark: "ND0002", external_tracking: "ZTO1", tracking_code: "PKG-1", description: "Shoes", pieces: 2, weight_kg: 10, cbm: 0.5 },
  { shipping_mark: null, external_tracking: null, tracking_code: "PKG-2", description: "Box", pieces: 1, weight_kg: 5, cbm: 0.25 },
];

describe("customs manifest", () => {
  it("keeps unmatched parcels, flagged, and totals every parcel", () => {
    const csv = customsManifestCsv({ code: "S1", container_no: "MSKU1", seal_no: "SL9" }, parcels);
    expect(csv).toContain("UNMATCHED — PENDING CLAIM");
    expect(csv).toContain('"TOTAL","2 lines","","3","15.00","0.750"');
    expect(csv).toContain('"MSKU1"');
  });
  it("counts parcels with no customer", () => expect(unmatchedCount(parcels)).toBe(1));
});
