import { describe, it, expect } from "bun:test";
import { airRatePerKg } from "./air-rates";

describe("air rates per kg", () => {
  it("express air is $30 normal and $35 special", () => {
    expect(airRatePerKg("BCL", "normal")).toBe(30);
    expect(airRatePerKg("BCL", "special")).toBe(35);
  });
  it("normal air stays $20 normal and $25 special", () => {
    expect(airRatePerKg("WP", "normal")).toBe(20);
    expect(airRatePerKg("WP", "special")).toBe(25);
  });
});
