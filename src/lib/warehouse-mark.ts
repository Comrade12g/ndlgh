/**
 * Builds the warehouse intake mark a customer gives their supplier, e.g.
 * prefix "GHO0007" + shipping mark "ND0005" -> "GHO0007 — ND0005".
 * The masked "***" in the warehouse template is replaced by the last three
 * digits of the customer's shipping mark / account id.
 */
export function lastThreeDigits(shippingMark: string | null | undefined): string | null {
  if (!shippingMark) return null;
  const digits = shippingMark.replace(/\D/g, "");
  if (!digits) return null;
  return digits.slice(-3).padStart(3, "0");
}

export function customerMark(
  markPrefix: string | null | undefined,
  shippingMark: string | null | undefined,
): string | null {
  const last3 = lastThreeDigits(shippingMark);
  if (!last3) return null;
  const suffix = shippingMark!.toUpperCase();
  void markPrefix;
  return suffix;
}

export type WarehouseForSupplier = {
  code?: string | null;
  name: string;
  name_local?: string | null;
  mark_prefix?: string | null;
  address?: string | null;
  address_local?: string | null;
  receiving_hours?: string | null;
  phones?: string | null;
};

/** Air cargo mark in the exact template the client gave: 【WPL-ND0016】 */
export function airMark(shippingMark: string | null | undefined): string {
  const mark = customerMark("WP", shippingMark);
  return mark ? `【WPL-${mark}】` : "【WPL-ND####】";
}

/** Express air (BCL) details; entry code, name and phone belong to the customer. */
export const EXPRESS_AIR_CODE = "BCL";
/** Retired supplier address; keep its warehouse record for historical cargo. */
export function isCurrentSupplierWarehouse(w: Pick<WarehouseForSupplier, "code" | "mark_prefix">): boolean {
  return w.code !== "WP" && w.mark_prefix !== "WP";
}
const EXPRESS_RECIPIENT = "NDL 7013";
const EXPRESS_SHIPPING_CODE = "BCL 7013";
const EXPRESS_EMAIL = "cephas@sustainagh.com";

/** True for both normal air (WP) and express air (BCL). */
export function isAirWarehouse(code: string | null | undefined): boolean {
  return code === "WP" || code === EXPRESS_AIR_CODE;
}

/** Express air shipping mark block the supplier writes on the parcel. */
export function expressMark(shippingMark: string | null | undefined, clientName?: string | null, clientPhone?: string | null): string {
  const mark = customerMark(EXPRESS_AIR_CODE, shippingMark) ?? "ND####";
  const name = clientName?.trim() || "CLIENT NAME";
  return [
    "Shipping Mark 唛头:",
    "NDL - Express 快件",
    `Name: ${mark} ${name}`,
    "Country: Accra",
    `Code: ${EXPRESS_SHIPPING_CODE}`,
    `Phone number: ${clientPhone?.trim() || "customers number"}`,
    `Email: ${EXPRESS_EMAIL}`,
  ].join("\n");
}

/** The mark to show and copy for a warehouse, in that warehouse's own format. */
export function warehouseMark(
  w: Pick<WarehouseForSupplier, "code" | "mark_prefix">,
  shippingMark: string | null | undefined,
  clientName?: string | null,
  clientPhone?: string | null,
): string | null {
  if (!customerMark(w.mark_prefix, shippingMark)) return null;
  if (w.code === EXPRESS_AIR_CODE) return expressMark(shippingMark, clientName, clientPhone);
  if (w.code === "WP") return airMark(shippingMark);
  return customerMark(w.mark_prefix, shippingMark);
}

/** Multi-line text a customer can paste to their supplier. */
export function buildSupplierText(
  w: WarehouseForSupplier,
  shippingMark: string | null | undefined,
  clientName?: string | null,
  clientPhone?: string | null,
): string {
  if (w.code === EXPRESS_AIR_CODE) {
    return [
      `收件人:${EXPRESS_RECIPIENT}`,
      w.phones ? `电话: ${w.phones}` : null,
      (w.address_local ?? w.address ?? "").trim() || null,
      "",
      expressMark(shippingMark, clientName, clientPhone),
    ]
      .filter((l) => l !== null)
      .join("\n");
  }
  const isAir = w.code === "WP" || w.mark_prefix === "WP";
  if (isAir) {
    // Exact one-line format, unchanged:
    // 【WPL-ND0016】CLIENT NAME 13428888064 广东省广州市越秀区广园西路94号迦南地国际采购中心1楼1037铺
    const mark = airMark(shippingMark);
    const name = clientName?.trim() || "CLIENT NAME";
    const rest = [w.phones, w.address_local ?? w.address].filter(Boolean).join(" ");
    return rest ? `${mark}${name} ${rest} ${mark}${name}` : `${mark}${name}`;
  }
  // Exact client sea format:
  // 进仓号：ND0146 / 唛头：NAME / 电话：ND0146 / 地址： ND0146 (NAME) <address>
  // ！！！请务必在外箱上标明是什么产品 / ！！！大货车请使用货车导航，附近有限高 / 联系人： <phones>
  const mark = customerMark(w.mark_prefix, shippingMark) ?? "ND####";
  const name = clientName?.trim() || "CLIENT NAME";
  const raw = (w.address_local ?? w.address ?? "").trim();
  const hasTruck = /大货车/.test(raw);
  const addr = raw
    .replace(/\s*大货车请使用货车导航[^\n]*/g, "")
    .replace(/\(导航定位:([^)]*)\)/g, "（导航定位：$1）")
    .trim();
  return [
    `进仓号：${mark}`,
    `唛头：${name}`,
    `电话：${mark}`,
    `地址： ${mark} (${name}) ${addr}`.trim(),
    "！！！请务必在外箱上标明是什么产品",
    hasTruck ? "！！！大货车请使用货车导航，附近有限高" : null,
    w.phones ? `联系人： ${w.phones}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}
