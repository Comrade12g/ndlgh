import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BUSINESS } from "../config/business";

type InvoicePdfPackage = {
  trackingCode: string;
  externalTracking: string | null;
  description: string | null;
  weightKg: number | null;
  cbm: number | null;
  pieces: number | null;
  notes: string | null;
};

type InvoicePdfData = {
  voyage?: { code: string; container_no: string | null; seal_no: string | null; vessel_or_flight: string | null; bol_no: string | null; port_of_loading: string | null; port_of_discharge: string | null; etd: string | null; eta: string | null } | null;
  number: string;
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  status: string;
  issueDate: string;
  dueDate: string | null;
  notes: string | null;
  customer: { fullName: string | null; phone: string | null; shippingMark: string | null };
  items: {
    description: string;
    qty: number;
    unitPrice: number;
    amount: number;
    package?: InvoicePdfPackage | null;
  }[];
  payments: { date: string; method: string; amount: number; reference: string | null }[];
};


const BRAND_NAVY = "#1A1A2E";
const BRAND_ORANGE = "#F97316";

/** Builds the invoice document without changing billing or payment records. */
export function createInvoicePdf(data: InvoicePdfData): jsPDF {
  if (data.currency !== "USD") throw new Error("NDL invoices must be in USD");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Header
  doc.setFontSize(20);
  doc.setTextColor(BRAND_NAVY);
  doc.setFont("helvetica", "bold");
  doc.text("NDL Global Shipping", margin, 50);

  doc.setFontSize(11);
  doc.setTextColor(BRAND_ORANGE);
  doc.text(data.status === "draft" ? "DRAFT — NOT ISSUED" : "INVOICE", pageWidth - margin, 50, { align: "right" });
  doc.setTextColor("#666666");
  doc.setFont("helvetica", "normal");
  doc.text(data.number, pageWidth - margin, 66, { align: "right" });

  // Customer + dates block
  doc.setFontSize(10);
  doc.setTextColor(BRAND_NAVY);
  doc.setFont("helvetica", "bold");
  doc.text("Billed to", margin, 100);
  doc.setFont("helvetica", "normal");
  doc.setTextColor("#333333");
  doc.text(data.customer.fullName ?? "Customer", margin, 116);
  if (data.customer.shippingMark)
    doc.text(`Shipping mark: ${data.customer.shippingMark}`, margin, 130);
  if (data.customer.phone)
    doc.text(data.customer.phone, margin, data.customer.shippingMark ? 144 : 130);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(BRAND_NAVY);
  doc.text("Issued", pageWidth - margin - 120, 100);
  doc.setFont("helvetica", "normal");
  doc.setTextColor("#333333");
  doc.text(data.issueDate, pageWidth - margin - 120, 116);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(BRAND_NAVY);
  doc.text("Due", pageWidth - margin - 120, 132);
  doc.setFont("helvetica", "normal");
  doc.setTextColor("#333333");
  doc.text(data.dueDate ?? "—", pageWidth - margin - 120, 148);

  let lineStart = 170;
  if (data.voyage) {
    const v = data.voyage;
    autoTable(doc, {
      startY: 170, margin: { left: margin, right: margin },
      body: [
        ["Container / shipment", v.container_no || v.code, "Seal", v.seal_no || "—"],
        ["Vessel / flight", v.vessel_or_flight || "—", "B/L", v.bol_no || "—"],
        ["Loading port", v.port_of_loading || "—", "Discharge port", v.port_of_discharge || "—"],
        ["ETD", v.etd || "—", "ETA", v.eta || "—"],
      ], styles: { fontSize: 9, cellPadding: 5 },
    });
    lineStart = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  }
  // Line items table
  autoTable(doc, {
    startY: lineStart,
    margin: { left: margin, right: margin },
    head: [["Description", "Qty", "Unit price", "Amount"]],
    body: data.items.map((i) => [
      i.description,
      i.qty.toString(),
      `${data.currency} ${i.unitPrice.toFixed(2)}`,
      `${data.currency} ${i.amount.toFixed(2)}`,
    ]),
    headStyles: { fillColor: [26, 26, 46], textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
  });

  // Packing list (per package: weights, CBM, tracking, description, notes)
  const packingRows = data.items
    .flatMap((i) => {
      const p = i.package;
      if (!p) return [];
      const desc = [p.description, p.notes ? `Notes: ${p.notes}` : null]
        .filter(Boolean)
        .join(" — ");
      return [[
        p.externalTracking || p.trackingCode,
        p.trackingCode,
        desc || "—",
        p.pieces != null ? String(p.pieces) : "—",
        p.weightKg != null ? p.weightKg.toFixed(2) : "—",
        p.cbm != null ? p.cbm.toFixed(3) : "—",
      ]];
    });

  if (packingRows.length) {
    const packingStart =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BRAND_NAVY);
    doc.text("Packing list", margin, packingStart);
    autoTable(doc, {
      startY: packingStart + 8,
      margin: { left: margin, right: margin },
      head: [["Supplier tracking", "Internal ref", "Item description / notes", "Pcs", "Weight (kg)", "CBM"]],
      body: packingRows,
      headStyles: { fillColor: [240, 240, 240], textColor: [26, 26, 46], fontStyle: "bold" },
      styles: { fontSize: 8, cellPadding: 5 },
      columnStyles: {
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
      },
    });

    // Packing list totals (weight + CBM)
    const totalWeight = data.items.reduce(
      (sum, i) => sum + (i.package?.weightKg ?? 0),
      0,
    );
    const totalCbm = data.items.reduce((sum, i) => sum + (i.package?.cbm ?? 0), 0);
    const totalPieces = data.items.reduce(
      (sum, i) => sum + (i.package?.pieces ?? 0),
      0,
    );
    const packingEnd =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor("#333333");
    doc.text(
      `Totals — Pieces: ${totalPieces}   Weight: ${totalWeight.toFixed(2)} kg   Volume: ${totalCbm.toFixed(3)} CBM`,
      margin,
      packingEnd,
    );
  }

  // Totals block
  const afterTable =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 40;

  const totalsX = pageWidth - margin - 180;
  doc.setFontSize(10);
  doc.setTextColor("#333333");
  doc.text("Subtotal", totalsX, afterTable);
  doc.text(`${data.currency} ${data.subtotal.toFixed(2)}`, pageWidth - margin, afterTable, {
    align: "right",
  });
  doc.text("Tax", totalsX, afterTable + 16);
  doc.text(`${data.currency} ${data.tax.toFixed(2)}`, pageWidth - margin, afterTable + 16, {
    align: "right",
  });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(BRAND_NAVY);
  doc.text("Total", totalsX, afterTable + 36);
  doc.text(`${data.currency} ${data.total.toFixed(2)}`, pageWidth - margin, afterTable + 36, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor("#059669");
  doc.text("Paid", totalsX, afterTable + 54);
  doc.text(`${data.currency} ${data.amountPaid.toFixed(2)}`, pageWidth - margin, afterTable + 54, {
    align: "right",
  });
  const outstanding = data.total - data.amountPaid;
  doc.setTextColor(outstanding > 0 ? BRAND_ORANGE : "#059669");
  doc.setFont("helvetica", "bold");
  doc.text("Balance due", totalsX, afterTable + 70);
  doc.text(`${data.currency} ${outstanding.toFixed(2)}`, pageWidth - margin, afterTable + 70, {
    align: "right",
  });

  let cursorY = afterTable + 100;

  // Payment history
  if (data.payments.length) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BRAND_NAVY);
    doc.text("Payment history", margin, cursorY);
    autoTable(doc, {
      startY: cursorY + 10,
      margin: { left: margin, right: margin },
      head: [["Date", "Method", "Reference", "Amount"]],
      body: data.payments.map((p) => [
        p.date,
        p.method.replace("_", " "),
        p.reference ?? "—",
        `${data.currency} ${p.amount.toFixed(2)}`,
      ]),
      headStyles: { fillColor: [240, 240, 240], textColor: [26, 26, 46], fontStyle: "bold" },
      styles: { fontSize: 9, cellPadding: 5 },
      columnStyles: { 3: { halign: "right" } },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }

  if (data.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(BRAND_NAVY);
    doc.text("Notes", margin, cursorY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#333333");
    const wrapped = doc.splitTextToSize(data.notes, pageWidth - margin * 2);
    doc.text(wrapped, margin, cursorY + 16);
    cursorY += 16 + wrapped.length * 12 + 24;
  }

  // Payment instructions are independent of the recorded payment history.
  if (cursorY + 210 > doc.internal.pageSize.getHeight() - margin) {
    doc.addPage();
    cursorY = margin;
  }
  const paymentDetails = BUSINESS.invoicePaymentDetails;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(BRAND_NAVY);
  doc.text(`Payment details - ${paymentDetails.heading}`, margin, cursorY);
  autoTable(doc, {
    startY: cursorY + 12,
    margin: { left: margin, right: margin, bottom: margin + 30 },
    head: [["Payment method", "Recipient", "Account / phone number"]],
    body: paymentDetails.accounts.map((account) => [account.method, account.recipient, account.number]),
    headStyles: { fillColor: [26, 26, 46], textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { fontSize: 10, cellPadding: 8 },
    columnStyles: { 2: { fontStyle: "bold" } },
  });
  const paymentEnd = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor("#333333");
  doc.text(paymentDetails.reminder, margin, paymentEnd + 18);
  return doc;
}

/** Builds the invoice PDF and triggers a browser download. Returns the generated filename. */
export function downloadInvoicePdf(data: InvoicePdfData): string {
  const doc = createInvoicePdf(data);
  const filename = `${data.number}.pdf`;
  doc.save(filename);
  return filename;
}
