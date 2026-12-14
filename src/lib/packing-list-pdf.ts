import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { DOCUMENT_THEME as T } from "../config/document-theme";

export type PackingParcel = { shipping_mark: string | null; description: string | null; pieces: number | null; weight_kg: number | string; cbm: number | string; external_tracking: string | null; tracking_code: string };
export type PackingShipment = { code: string; container_no: string | null; seal_no?: string | null; vessel_or_flight?: string | null };

/** One container packing list PDF, grouped by customer mark; no prices. */
export function createPackingListPdf(s: PackingShipment, parcels: PackingParcel[]): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text("PACKING LIST", 40, 50);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(`Next Day Logistics · Container ${s.container_no || s.code} · Seal ${s.seal_no || "—"} · Vessel ${s.vessel_or_flight || "—"}`, 40, 66);
  const rows = [...parcels].sort((a, b) => (a.shipping_mark || "~").localeCompare(b.shipping_mark || "~"));
  const sum = (f: (p: PackingParcel) => number) => rows.reduce((t, p) => t + f(p), 0);
  autoTable(doc, {
    startY: 80, theme: "plain", styles: { font: "helvetica", fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: T.navy, textColor: 255, fontStyle: "bold" },
    head: [["NO.", "MARK", "DESCRIPTION", "CTNS", "KGS", "CBM", "SUPPLIER TRACKING"]],
    body: rows.map((p, i) => [i + 1, p.shipping_mark || "UNMATCHED", p.description || "", p.pieces ?? 1, Number(p.weight_kg).toFixed(1), Number(p.cbm).toFixed(3), p.external_tracking || p.tracking_code]),
    foot: [["", "TOTAL", `${rows.length} parcels`, sum((p) => Number(p.pieces ?? 1)), sum((p) => Number(p.weight_kg)).toFixed(1), sum((p) => Number(p.cbm)).toFixed(3), ""]],
    footStyles: { fontStyle: "bold" },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    didParseCell: (d) => { if (d.section !== "body" && [3, 4, 5].includes(d.column.index)) d.cell.styles.halign = "right"; },
  });
  return doc;
}
