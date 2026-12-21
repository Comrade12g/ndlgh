// Pure stock, LCL-order and goods-name rules shared by the staff stock screens.
import { STAGE_LABEL, STAGE_ORDER, stageOf, type PipelineStage } from "@/lib/cargo-pipeline";
import { dateKey } from "@/lib/ops-home";

export interface StockParcel {
  id: string;
  mark: string | null;
  customerId: string | null;
  customerName: string | null;
  warehouse: string | null;
  receivedAt: string | null;
  tracking: string | null;
  description: string | null;
  pieces: number;
  kgs: number;
  cbm: number;
  status: string;
  photos: string[];
  shipmentId: string | null;
  shipmentCode: string | null;
  containerNo: string | null;
}

export interface OrderInvoice {
  customer_id: string | null;
  shipment_id: string | null;
  total: number | string | null;
  amount_paid: number | string | null;
  status: string;
}

export interface LclOrder {
  key: string;
  orderNo: string;
  shipmentId: string | null;
  shipmentCode: string | null;
  containerNo: string | null;
  mark: string;
  customerName: string | null;
  stage: PipelineStage;
  parcels: number;
  pieces: number;
  kgs: number;
  cbm: number;
  receivableUsd: number;
  paidUsd: number;
  hasDraft: boolean;
}

const UNMATCHED = "UNMATCHED";

/** One order per customer mark per container; cargo not yet loaded is one "in warehouse" order per mark. */
export function lclOrders(parcels: StockParcel[], invoices: OrderInvoice[]): LclOrder[] {
  const map = new Map<string, LclOrder & { customerId: string | null }>();
  for (const p of parcels) {
    const mark = p.mark || UNMATCHED;
    const key = `${p.shipmentId ?? "stock"}|${mark}`;
    const stage = stageOf(p.status);
    const o = map.get(key);
    if (!o) {
      map.set(key, {
        key,
        orderNo: `${p.shipmentCode ?? "STOCK"}-${mark}`,
        shipmentId: p.shipmentId,
        shipmentCode: p.shipmentCode,
        containerNo: p.containerNo,
        mark,
        customerId: p.customerId,
        customerName: p.customerName,
        stage,
        parcels: 1,
        pieces: p.pieces,
        kgs: p.kgs,
        cbm: p.cbm,
        receivableUsd: 0,
        paidUsd: 0,
        hasDraft: false,
      });
      continue;
    }
    o.parcels += 1;
    o.pieces += p.pieces;
    o.kgs += p.kgs;
    o.cbm += p.cbm;
    // An order is only as far along as its slowest parcel.
    if (STAGE_ORDER.indexOf(stage) < STAGE_ORDER.indexOf(o.stage)) o.stage = stage;
  }
  for (const inv of invoices) {
    if (inv.status === "void" || !inv.shipment_id || !inv.customer_id) continue;
    for (const o of map.values()) {
      if (o.shipmentId === inv.shipment_id && o.customerId === inv.customer_id) {
        o.receivableUsd += Number(inv.total ?? 0);
        o.paidUsd += Number(inv.amount_paid ?? 0);
        if (inv.status === "draft") o.hasDraft = true;
      }
    }
  }
  return [...map.values()]
    .map(({ customerId: _c, ...o }) => o)
    .sort((a, b) => (b.shipmentCode ?? "").localeCompare(a.shipmentCode ?? "") || a.mark.localeCompare(b.mark));
}

export interface StockFilter {
  q?: string;
  wh?: string;
  from?: string;
  to?: string;
  loaded?: string;
  stage?: string;
  container?: string;
}

export function filterStock(parcels: StockParcel[], f: StockFilter): StockParcel[] {
  const q = f.q?.trim().toLowerCase();
  return parcels.filter((p) => {
    if (f.wh && p.warehouse !== f.wh) return false;
    if (f.container && p.shipmentId !== f.container) return false;
    if (f.loaded === "yes" && !p.shipmentId) return false;
    if (f.loaded === "no" && p.shipmentId) return false;
    if (f.stage && stageOf(p.status) !== f.stage) return false;
    if (f.from || f.to) {
      if (!p.receivedAt) return false;
      const day = dateKey(new Date(p.receivedAt));
      if (f.from && day < f.from) return false;
      if (f.to && day > f.to) return false;
    }
    if (q) {
      const hay = [p.mark, p.customerName, p.tracking, p.description, p.shipmentCode, p.containerNo]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface StockSummaryRow {
  mark: string;
  customerName: string | null;
  parcels: number;
  pieces: number;
  kgs: number;
  cbm: number;
  loadedCbm: number;
}

export function stockByCustomer(parcels: StockParcel[]): StockSummaryRow[] {
  const map = new Map<string, StockSummaryRow>();
  for (const p of parcels) {
    const mark = p.mark || UNMATCHED;
    const r = map.get(mark) ?? { mark, customerName: p.customerName, parcels: 0, pieces: 0, kgs: 0, cbm: 0, loadedCbm: 0 };
    r.parcels += 1;
    r.pieces += p.pieces;
    r.kgs += p.kgs;
    r.cbm += p.cbm;
    if (p.shipmentId) r.loadedCbm += p.cbm;
    map.set(mark, r);
  }
  return [...map.values()].sort((a, b) => a.mark.localeCompare(b.mark));
}

const esc = (v: unknown) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
const csv = (rows: unknown[][]) => "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");

export function stockCsv(parcels: StockParcel[]): string {
  return csv([
    ["Warehouse", "Received", "Mark", "Customer", "Supplier tracking", "Description", "PCS", "KGS", "CBM", "Stock status", "Loading status", "Container"],
    ...parcels.map((p) => [
      p.warehouse ?? "",
      p.receivedAt ? dateKey(new Date(p.receivedAt)) : "",
      p.mark ?? UNMATCHED,
      p.customerName ?? "",
      p.tracking ?? "",
      p.description ?? "",
      p.pieces,
      p.kgs.toFixed(2),
      p.cbm.toFixed(3),
      STAGE_LABEL[stageOf(p.status)],
      p.shipmentId ? "Loaded" : "Not loaded",
      [p.shipmentCode, p.containerNo].filter(Boolean).join(" / "),
    ]),
  ]);
}

export function stockSummaryCsv(rows: StockSummaryRow[]): string {
  return csv([
    ["Mark", "Customer", "Parcels", "PCS", "KGS", "CBM", "Loaded CBM", "Not loaded CBM"],
    ...rows.map((r) => [r.mark, r.customerName ?? "", r.parcels, r.pieces, r.kgs.toFixed(2), r.cbm.toFixed(3), r.loadedCbm.toFixed(3), (r.cbm - r.loadedCbm).toFixed(3)]),
  ]);
}

export function lclOrdersCsv(orders: LclOrder[]): string {
  return csv([
    ["Order no.", "Container", "Mark", "Customer", "Stock status", "Parcels", "Cartons", "KGS", "CBM", "Receivable USD", "Paid USD", "Balance USD", "Invoice"],
    ...orders.map((o) => [
      o.orderNo,
      [o.shipmentCode, o.containerNo].filter(Boolean).join(" / ") || "In warehouse",
      o.mark,
      o.customerName ?? "",
      STAGE_LABEL[o.stage],
      o.parcels,
      o.pieces,
      o.kgs.toFixed(2),
      o.cbm.toFixed(3),
      o.receivableUsd.toFixed(2),
      o.paidUsd.toFixed(2),
      (o.receivableUsd - o.paidUsd).toFixed(2),
      o.receivableUsd === 0 ? "Not invoiced" : o.hasDraft ? "Draft" : "Issued",
    ]),
  ]);
}

export interface GoodsName {
  id: string;
  name_zh: string;
  name_en: string;
}

/** Dictionary entries matching what staff typed, in Chinese or English. */
export function suggestGoodsNames(typed: string, names: GoodsName[], limit = 4): GoodsName[] {
  const t = typed.trim().toLowerCase();
  if (!t) return [];
  return names
    .filter((n) => {
      const zh = n.name_zh.trim().toLowerCase();
      const en = n.name_en.trim().toLowerCase();
      return en !== t && (zh.includes(t) || t.includes(zh) || en.includes(t));
    })
    .slice(0, limit);
}
