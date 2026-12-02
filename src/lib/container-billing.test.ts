import { describe, expect, it } from "bun:test";
import { canReleaseCargo, groupCargoByShipment, isIssuedInvoice } from "./container-billing";
const links = [{ package_id: "a", shipment_id: "container-a" }, { package_id: "b", shipment_id: "container-b" }];
const invoices = [{ id: "ia", shipment_id: "container-a", status: "paid", total: 230, amount_paid: 230 }, { id: "ib", shipment_id: "container-b", status: "sent", total: 460, amount_paid: 0 }];
const items = [{ invoice_id: "ia", package_id: "a" }, { invoice_id: "ib", package_id: "b" }];
describe("container billing", () => {
  it("keeps different containers and warehouse-only cargo separate", () => {
    const grouped = groupCargoByShipment([{ id: "a" }, { id: "b" }, { id: "warehouse" }], links);
    expect(grouped.get("container-a")).toEqual([{ id: "a" }]);
    expect(grouped.get("container-b")).toEqual([{ id: "b" }]);
    expect(grouped.get("unassigned")).toEqual([{ id: "warehouse" }]);
  });
  it("allows paid container A despite unpaid container B", () => expect(canReleaseCargo("a", "container-a", invoices, items, links)).toBe(true));
  it("blocks cargo in an unpaid container", () => expect(canReleaseCargo("b", "container-b", invoices, items, links)).toBe(false));
  it("does not accept another container invoice", () => expect(canReleaseCargo("a", "container-b", invoices, items, links)).toBe(false));
  it("blocks duplicate container assignments", () => expect(canReleaseCargo("a", "container-a", invoices, items, [...links, { package_id: "a", shipment_id: "container-b" }])).toBe(false));
  it("never treats a draft as paid clearance", () => expect(canReleaseCargo("a", "container-a", [{ ...invoices[0], id: "ia", shipment_id: "container-a", status: "draft", total: 230, amount_paid: 230 }], items, links)).toBe(false));
  it("hides unissued drafts", () => expect(isIssuedInvoice({ status: "draft" })).toBe(false));
  it("hides void invoices", () => expect(isIssuedInvoice({ status: "void" })).toBe(false));
  it("shows issued invoices", () => expect(isIssuedInvoice({ status: "sent" })).toBe(true));
});