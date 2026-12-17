import { EXPRESS_AIR_CODE, isAirWarehouse } from "./warehouse-mark";

export type AirCategory = "normal" | "special";

/** USD per kg, confirmed by the owner. Must match price_package_line in the database. */
export function airRatePerKg(warehouseCode: string | null | undefined, category: AirCategory): number {
  if (warehouseCode === EXPRESS_AIR_CODE) return category === "special" ? 35 : 30;
  return category === "special" ? 25 : 20;
}

export { isAirWarehouse };
