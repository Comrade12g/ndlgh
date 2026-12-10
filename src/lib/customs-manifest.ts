export type ManifestShipment = { code: string; ndl_reference?: string | null; container_no?: string | null; seal_no?: string | null; vessel_or_flight?: string | null; bol_no?: string | null; port_of_loading?: string | null; port_of_discharge?: string | null };
export type ManifestParcel = { shipping_mark: string | null; external_tracking: string | null; tracking_code: string; description: string | null; pieces?: number | null; weight_kg: number | null; cbm: number | null };

const esc = (v: unknown) => '"' + String(v ?? "").replaceAll('"', '""') + '"';

/** Customs/clearing-agent manifest: header block, one row per parcel, totals. Unmatched parcels are flagged, never dropped. */
export function customsManifestCsv(s: ManifestShipment, parcels: ManifestParcel[]): string {
  const sorted = [...parcels].sort((a, b) => (a.shipping_mark ?? "~").localeCompare(b.shipping_mark ?? "~"));
  const tot = sorted.reduce((t, p) => ({ pcs: t.pcs + Number(p.pieces ?? 1), kg: t.kg + Number(p.weight_kg ?? 0), cbm: t.cbm + Number(p.cbm ?? 0) }), { pcs: 0, kg: 0, cbm: 0 });
  const rows: unknown[][] = [
    ["CARGO MANIFEST — NEXT DAY LOGISTICS"],
    ["Reference", s.ndl_reference || s.code, "Container No.", s.container_no || "", "Seal No.", s.seal_no || ""],
    ["Vessel / Voyage", s.vessel_or_flight || "", "B/L No.", s.bol_no || "", "", ""],
    ["Port of loading", s.port_of_loading || "", "Port of discharge", s.port_of_discharge || "Tema, Ghana", "", ""],
    [],
    ["No.", "Shipping mark", "Supplier tracking no.", "Description of goods", "Pkgs", "Gross weight (kg)", "Volume (CBM)"],
    ...sorted.map((p, i) => [i + 1, p.shipping_mark || "UNMATCHED — PENDING CLAIM", p.external_tracking || p.tracking_code, p.description || "", Number(p.pieces ?? 1), Number(p.weight_kg ?? 0).toFixed(2), Number(p.cbm ?? 0).toFixed(3)]),
    ["", "TOTAL", `${sorted.length} lines`, "", tot.pcs, tot.kg.toFixed(2), tot.cbm.toFixed(3)],
  ];
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

export const unmatchedCount = (parcels: { shipping_mark: string | null }[]) => parcels.filter((p) => !p.shipping_mark).length;
