import { describe, expect, it } from "bun:test";
import { CONTAINER_SIZES, fillPercent, fillTone } from "@/lib/container-capacity";

describe("container capacity", () => {
  it("measures 40HQ fill against 68 CBM", () => {
    expect(fillPercent(34, CONTAINER_SIZES["40HQ"].cbm)).toBe(50);
  });
  it("warns near and over capacity", () => {
    expect(fillTone(89.9)).toBe("ok");
    expect(fillTone(92)).toBe("near");
    expect(fillTone(101)).toBe("over");
  });
});
