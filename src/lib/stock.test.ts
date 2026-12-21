import { describe, expect, test } from "bun:test";
import { filterStock, lclOrders, stockByCustomer, suggestGoodsNames, type StockParcel } from "./stock";

const parcel = (over: Partial<StockParcel>): StockParcel => ({
  id: "p", mark: "ND0068", customerId: "c68", customerName: "Robert", warehouse: "CN",
  receivedAt: new Date(2026, 11, 7, 10).toISOString(), tracking: "YT1", description: "Shoes",
  pieces: 1, kgs: 10, cbm: 1, status: "received", photos: [], shipmentId: null, shipmentCode: null, containerNo: null,
  ...over,
});

describe("LCL orders", () => {
  const parcels = [
    parcel({ id: "a", shipmentId: "s1", shipmentCode: "SHP-1", status: "in_transit", pieces: 2, cbm: 1.5 }),
    parcel({ id: "b", shipmentId: "s1", shipmentCode: "SHP-1", status: "loaded", pieces: 3, cbm: 0.5 }),
    parcel({ id: "c", shipmentId: "s2", shipmentCode: "SHP-2", status: "in_transit" }),
    parcel({ id: "d" }),
    parcel({ id: "e", mark: null, customerId: null, customerName: null }),
  ];
  const orders = lclOrders(parcels, [
    { customer_id: "c68", shipment_id: "s1", total: 550, amount_paid: 200, status: "sent" },
    { customer_id: "c68", shipment_id: "s1", total: 999, amount_paid: 0, status: "void" },
    { customer_id: "c68", shipment_id: "s2", total: 275, amount_paid: 0, status: "draft" },
  ]);

  test("a customer with cargo in two containers gets one order per container", () => {
    expect(orders.filter((o) => o.mark === "ND0068" && o.shipmentId).map((o) => o.orderNo).sort()).toEqual(["SHP-1-ND0068", "SHP-2-ND0068"]);
  });

  test("order totals add up cartons and volume and take the slowest parcel's status", () => {
    const o = orders.find((x) => x.orderNo === "SHP-1-ND0068")!;
    expect([o.parcels, o.pieces, o.cbm, o.stage]).toEqual([2, 5, 2, "loaded"]);
  });

  test("receivable uses that container's invoices only and ignores void ones", () => {
    const o = orders.find((x) => x.orderNo === "SHP-1-ND0068")!;
    expect([o.receivableUsd, o.paidUsd, o.hasDraft]).toEqual([550, 200, false]);
    expect(orders.find((x) => x.orderNo === "SHP-2-ND0068")!.hasDraft).toBe(true);
  });

  test("cargo not yet loaded stays a warehouse order with nothing receivable", () => {
    const o = orders.find((x) => x.orderNo === "STOCK-ND0068")!;
    expect([o.parcels, o.receivableUsd]).toEqual([1, 0]);
    expect(orders.some((x) => x.mark === "UNMATCHED")).toBe(true);
  });
});

describe("stock statistics", () => {
  const parcels = [
    parcel({ id: "a", shipmentId: "s1", cbm: 2 }),
    parcel({ id: "b", warehouse: "YW", receivedAt: new Date(2026, 11, 20, 9).toISOString(), tracking: "JT999" }),
  ];
  test("filters by loading status, warehouse, receive date and tracking search", () => {
    expect(filterStock(parcels, { loaded: "no" }).map((p) => p.id)).toEqual(["b"]);
    expect(filterStock(parcels, { wh: "CN" }).map((p) => p.id)).toEqual(["a"]);
    expect(filterStock(parcels, { from: "2026-12-10", to: "2026-12-31" }).map((p) => p.id)).toEqual(["b"]);
    expect(filterStock(parcels, { q: "jt99" }).map((p) => p.id)).toEqual(["b"]);
  });
  test("customer summary splits loaded from waiting volume", () => {
    expect(stockByCustomer(parcels)).toEqual([{ mark: "ND0068", customerName: "Robert", parcels: 2, pieces: 2, kgs: 20, cbm: 3, loadedCbm: 2 }]);
  });
});

test("goods name suggestions match Chinese or English text", () => {
  const names = [{ id: "1", name_zh: "鞋子", name_en: "Shoes" }, { id: "2", name_zh: "手机壳", name_en: "Phone cases" }];
  expect(suggestGoodsNames("鞋子", names).map((n) => n.name_en)).toEqual(["Shoes"]);
  expect(suggestGoodsNames("phone", names).map((n) => n.name_en)).toEqual(["Phone cases"]);
  expect(suggestGoodsNames("Shoes", names)).toEqual([]);
});
