// Usable loading capacity per container size (industry planning figures).
export const CONTAINER_SIZES = {
  "20GP": { cbm: 28, kg: 21700 },
  "40GP": { cbm: 58, kg: 26500 },
  "40HQ": { cbm: 68, kg: 26500 },
} as const;
export type ContainerSize = keyof typeof CONTAINER_SIZES;

export function fillPercent(used: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.round((used / capacity) * 1000) / 10;
}

export function fillTone(pct: number): "ok" | "near" | "over" {
  return pct > 100 ? "over" : pct >= 90 ? "near" : "ok";
}
