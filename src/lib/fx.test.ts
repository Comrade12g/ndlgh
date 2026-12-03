import { describe, expect, it } from "bun:test";
import { ghsToUsd, usdToGhs } from "./fx";

describe("daily exchange rate", () => {
  it("credits the USD invoice with cedis divided by the day's rate", () => {
    expect(ghsToUsd(1580, 15.8)).toBe(100);
  });
  it("shows the cedi equivalent of a USD amount", () => {
    expect(usdToGhs(22.65, 15.8)).toBe(357.87);
  });
  it("refuses a missing rate", () => {
    expect(() => ghsToUsd(100, 0)).toThrow();
  });
});
