import { describe, expect, it } from "bun:test";
import { customerOnlyIds, inactiveCustomers, outreachPhone, uniqueRecipients } from "./customer-outreach";

const customer = { id: "one", full_name: "Customer", shipping_mark: "ND0001", phone: "0500229352", created_at: "2026-12-04", last_reminder: null };
describe("first shipment outreach", () => {
  it("excludes staff even when they also have a customer role", () => {
    expect([...customerOnlyIds([{ user_id: "one", role: "customer" }, { user_id: "one", role: "admin" }, { user_id: "two", role: "customer" }])]).toEqual(["two"]);
  });
  it("includes customers with entry codes and zero cargo", () => {
    expect(inactiveCustomers([customer], [])).toHaveLength(1);
  });
  it("excludes customers with any cargo, including cargo still in the warehouse", () => {
    expect(inactiveCustomers([customer], [{ customer_id: "one", shipping_mark: null }])).toHaveLength(0);
  });
  it("excludes cargo matched only by entry code", () => {
    expect(inactiveCustomers([customer], [{ customer_id: null, shipping_mark: "ND0001" }])).toHaveLength(0);
  });
  it("requires the ND plus four-digit entry code", () => {
    expect(inactiveCustomers([{ ...customer, shipping_mark: "NDL-GH-0001" }], [])).toHaveLength(0);
  });
  it("sends once to shared phones and excludes unusable numbers", () => {
    expect(uniqueRecipients([customer, { ...customer, id: "two", phone: "+233500229352" }, { ...customer, id: "three", phone: "123" }])).toHaveLength(1);
  });
  it("normalizes Ghana numbers for WhatsApp and SMS", () => {
    expect(outreachPhone("0500229352")).toBe("233500229352");
    expect(outreachPhone("233123")).toBeNull();
  });
});