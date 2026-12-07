// Shared cargo lifecycle stages used by the V2 portal and ops cockpit.
export type PipelineStage = "china" | "loaded" | "on_water" | "ghana" | "done" | "issue";

export const STAGE_LABEL: Record<PipelineStage, string> = {
  china: "At China warehouse",
  loaded: "Loaded in container",
  on_water: "On the water",
  ghana: "Arrived in Ghana",
  done: "Collected / delivered",
  issue: "Needs attention",
};

export const STAGE_ORDER: PipelineStage[] = ["china", "loaded", "on_water", "ghana", "done", "issue"];

export function stageOf(status: string): PipelineStage {
  switch (status) {
    case "expected":
    case "received":
    case "weighed":
      return "china";
    case "loaded":
      return "loaded";
    case "in_transit":
      return "on_water";
    case "arrived_gh":
    case "ready_delivery":
      return "ghana";
    case "delivered":
      return "done";
    default:
      return "issue";
  }
}

export function countByStage(rows: { status: string }[]): Record<PipelineStage, number> {
  const out: Record<PipelineStage, number> = { china: 0, loaded: 0, on_water: 0, ghana: 0, done: 0, issue: 0 };
  for (const r of rows) out[stageOf(r.status)] += 1;
  return out;
}

export function outstandingUsd(invoices: { total: number | string | null; amount_paid: number | string | null; status: string }[]): number {
  return invoices
    .filter((i) => i.status !== "draft" && i.status !== "void")
    .reduce((s, i) => s + Math.max(0, Number(i.total ?? 0) - Number(i.amount_paid ?? 0)), 0);
}
