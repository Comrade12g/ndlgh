import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { BUSINESS } from "../config/business";
import { DOCUMENT_THEME as T } from "../config/document-theme";
import logoAsset from "../assets/ndl-logo.png.asset.json";

type InvoicePdfPackage = {
  trackingCode: string; externalTracking: string | null; description: string | null;
  weightKg: number | null; cbm: number | null; pieces: number | null; notes: string | null;
};
export type InvoicePdfData = {
  voyage?: { code: string; container_no: string | null; seal_no: string | null; vessel_or_flight: string | null; bol_no: string | null; port_of_loading: string | null; port_of_discharge: string | null; etd: string | null; eta: string | null } | null;
  number: string; currency: string; subtotal: number; tax: number; total: number;
  amountPaid: number; status: string; issueDate: string; dueDate: string | null; notes: string | null;
  customer: { fullName: string | null; phone: string | null; shippingMark: string | null };
  items: { description: string; qty: number; unitPrice: number; amount: number; unit?: string | null; package?: InvoicePdfPackage | null }[];
  payments: { date: string; method: string; amount: number; reference: string | null }[];
};

/** Hide generated cargo identifiers in presentation only; stored descriptions stay intact. */
export function customerCargoText(value: string): string {
  return value.replace(/\s*[—–-]?\s*\bPKG-[A-Z0-9-]+\b/gi, "").trim().replace(/^"\s*|\s*"$/g, "");
}
function trackingText(value: string): string {
  return value.replace(/"/g, "").split(/\s*[/,;\n]+\s*/).map((part) => part.trim()).filter(Boolean).join(" / ");
}
function dateText(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(`${match[0]}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Pure presentation: never recalculates or writes invoice lines or payments. */
export function createInvoicePdf(data: InvoicePdfData, logoDataUrl?: string): jsPDF {
  if (data.currency !== "USD") throw new Error("NDL invoices must be in USD");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const m = 40; const width = w - m * 2; const bottom = h - 48;
  const money = (n: number) => `USD ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  doc.setProperties({ title: `${data.number} | ${BUSINESS.name}`, author: BUSINESS.name, subject: "USD freight invoice" });
  function text(value: string | string[], x: number, y: number, size = 9, color: string = T.ink, bold = false, align: "left" | "right" | "center" = "left") {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(color);
    doc.text(value, x, y, { align });
  }
  function ensure(y: number, space: number) {
    if (y + space <= bottom) return y;
    doc.addPage();
    text(BUSINESS.name, m, 36, 11, T.navy, true);
    text(`${data.number} | Continued`, w - m, 36, 9, T.muted, false, "right");
    return 64;
  }
  const endTable = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const tableMargin = { left: m, right: m, top: 64, bottom: 52 };
  const tableStyle = { font: "helvetica", fontSize: 8.5, cellPadding: { top: 6, bottom: 6, left: 6, right: 6 }, textColor: T.ink, lineColor: T.line, lineWidth: { bottom: 0.5 }, valign: "middle" as const, overflow: "linebreak" as const };
  const headStyle = { fillColor: T.paper, textColor: T.navy, fontStyle: "bold" as const, fontSize: 7.5, lineWidth: { bottom: 1 }, lineColor: T.navy };
  // Minimalist grid: hairline row dividers only, headers inherit their column's alignment.
  const openTable = (aligns: Record<number, "left" | "right" | "center">) => ({
    theme: "plain" as const,
    didParseCell: (hook: { section: string; column: { index: number }; cell: { styles: { halign?: string } } }) => {
      const a = aligns[hook.column.index]; if (a && hook.section !== "body") hook.cell.styles.halign = a;
    },
  });
  function section(label: string, y: number) {
    doc.setFillColor(T.orange); doc.rect(m, y - 6, 3, 12, "F");
    text(label, m + 10, y + 4, 10, T.navy, true);
  }

  doc.setFillColor(T.orange); doc.rect(m, 26, width, 3, "F");
  if (logoDataUrl) doc.addImage(logoDataUrl, "PNG", m - 4, 34, 88, 88);
  const letterX = logoDataUrl ? m + 98 : m;
  text(BUSINESS.name, letterX, 55, 16, T.navy, true);
  text(BUSINESS.officeStreet, letterX, 73, 8.5, T.muted);
  text(`${BUSINESS.officeLocality}, Ghana | ${BUSINESS.phone}`, letterX, 86, 8.5, T.muted);
  text(BUSINESS.email, letterX, 99, 8.5, T.muted);
  text(BUSINESS.domain.replace("https://", ""), letterX, 112, 8.5, T.sky);
  text("INVOICE", w - m, 55, 22, T.navy, true, "right");
  text(data.number, w - m, 75, 11, T.navy, true, "right");
  text(data.status === "draft" ? "DRAFT - NOT ISSUED" : data.status === "void" ? "VOID" : data.status.replaceAll("_", " ").toUpperCase(), w - m, 93, 8.5, T.orange, true, "right");

  doc.setDrawColor(T.line); doc.line(m, 132, w - m, 132);
  text("BILL TO", m, 151, 8, T.muted, true);
  const customerLines = doc.splitTextToSize(data.customer.fullName || "Customer", 265) as string[];
  text(customerLines, m, 170, 13, T.navy, true);
  let y = 170 + (customerLines.length - 1) * 15;
  if (data.customer.phone) { y += 17; text(data.customer.phone, m, y, 9, T.muted); }
  if (data.customer.shippingMark) {
    y += 24;
    doc.setFillColor(T.navy); doc.roundedRect(m, y - 14, 158, 25, 3, 3, "F");
    text("SHIPPING MARK", m + 10, y + 2, 7, T.paper);
    text(data.customer.shippingMark, m + 148, y + 2, 12, T.paper, true, "right");
  }
  const datesX = w - m - 178;
  text(data.status === "draft" ? "Prepared" : "Issue date", datesX, 151, 8, T.muted);
  text(dateText(data.issueDate), w - m, 151, 9, T.ink, false, "right");
  if (data.dueDate) { text("Due date", datesX, 171, 8, T.muted); text(dateText(data.dueDate), w - m, 171, 9, T.ink, false, "right"); }
  text("Currency", datesX, 191, 8, T.muted); text("USD", w - m, 191, 9, T.navy, true, "right");
  y = Math.max(y + 30, 224);

  if (data.voyage) {
    const v = data.voyage;
    const details = [
      [v.container_no ? "Container" : "Shipment", v.container_no || v.code],
      ["Seal", v.seal_no], ["Vessel / flight", v.vessel_or_flight], ["B/L", v.bol_no],
      ["Loading port", v.port_of_loading], ["Discharge port", v.port_of_discharge],
      ["ETD", v.etd ? dateText(v.etd) : null], ["ETA", v.eta ? dateText(v.eta) : null],
    ].filter((entry) => entry[1]);
    if (details.length) {
      const rows: string[][] = [];
      for (let i = 0; i < details.length; i += 2) {
        const left = details[i]; const right = details[i + 1];
        rows.push([left?.[0] ?? "", left?.[1] ?? "", right?.[0] ?? "", right?.[1] ?? ""]);
      }
      autoTable(doc, { startY: y, margin: tableMargin, theme: "plain", body: rows,
        styles: { ...tableStyle, fontSize: 8, fillColor: T.surface, cellPadding: 6 },
        columnStyles: { 0: { cellWidth: 72, textColor: T.muted }, 1: { cellWidth: width / 2 - 72, fontStyle: "bold" }, 2: { cellWidth: 72, textColor: T.muted }, 3: { cellWidth: width / 2 - 72, fontStyle: "bold" } },
      });
      y = endTable() + 18;
    }
  }
  // Packing list carries physical cargo only; charges live in the accounting table (Speed Cargo style).
  const cargo = data.items.filter((item) => item.package);
  const extras = data.items.filter((item) => !item.package);
  if (cargo.length) {
    y = ensure(y, 60);
    section("PACKING LIST", y);
    const sum = (f: (p: InvoicePdfPackage) => number | null) => cargo.reduce((s, i) => s + (f(i.package!) ?? 0), 0);
    autoTable(doc, {
      startY: y + 16, margin: tableMargin,
      head: [["NO.", "DESCRIPTION OF GOODS", "CTNS", "KGS", "CBM", "COURIER / SUPPLIER TRACKING NO."]],
      body: cargo.map((item, index) => {
        const p = item.package!;
        const description = customerCargoText(p.description || "") || customerCargoText(item.description) || "Cargo";
        const tracking = p.externalTracking?.trim() ? trackingText(p.externalTracking).split(" / ").join("  •  ") : "—";
        return [String(index + 1), p.notes ? `${description}\n${customerCargoText(p.notes)}` : description,
          p.pieces != null ? String(p.pieces) : "—", p.weightKg != null ? p.weightKg.toFixed(2) : "—", p.cbm != null ? p.cbm.toFixed(3) : "—", tracking];
      }),
      foot: [["", "TOTAL", String(sum((p) => p.pieces)), sum((p) => p.weightKg).toFixed(2), sum((p) => p.cbm).toFixed(3), ""]],
      ...openTable({ 0: "center", 2: "right", 3: "right", 4: "right" }),
      styles: tableStyle, headStyles: headStyle,
      footStyles: { fillColor: T.surface, textColor: T.navy, fontStyle: "bold", fontSize: 9, lineWidth: { top: 1 }, lineColor: T.navy },
      columnStyles: { 0: { cellWidth: 30, halign: "center", textColor: T.muted }, 1: { cellWidth: 150 }, 2: { cellWidth: 42, halign: "right" }, 3: { cellWidth: 52, halign: "right" }, 4: { cellWidth: 56, halign: "right" }, 5: { cellWidth: width - 330, fontSize: 7.5, textColor: T.muted } },
      rowPageBreak: "avoid",
    });
    y = endTable() + 22;
  }
  // Accounting groups cargo lines by their stored rate; amounts are summed, never recalculated.
  const groups = new Map<string, { rate: number; unit: string; qty: number; amount: number }>();
  for (const item of cargo) {
    const unit = (item.unit ?? "CBM").toUpperCase();
    const key = `${item.unitPrice}|${unit}`;
    const g = groups.get(key) ?? { rate: item.unitPrice, unit, qty: 0, amount: 0 };
    g.qty += item.qty; g.amount += item.amount; groups.set(key, g);
  }
  const qtyText = (g: { unit: string; qty: number }) =>
    g.unit === "UNIT" ? `${g.qty} PCS` : `${g.qty.toFixed(3)} ${g.unit === "TON" || g.unit === "KG" ? g.unit : "CBM"}`;
  const freightLabel = /air|flight/i.test(data.voyage?.vessel_or_flight ?? "") ? "AIR FREIGHT" : "OCEAN FREIGHT";
  const accounting = [
    ...[...groups.values()].map((g) => [freightLabel, g.rate.toFixed(2), qtyText(g), g.amount.toFixed(2)]),
    ...extras.map((item) => [customerCargoText(item.description).toUpperCase() || "CHARGE", item.unitPrice.toFixed(2), String(item.qty), item.amount.toFixed(2)]),
  ].map((row, index) => [String(index + 1), ...row, "USD"]);
  y = ensure(y, 70);
  section("ACCOUNTING", y);
  autoTable(doc, {
    startY: y + 16, margin: tableMargin, head: [["NO.", "DETAIL", "RATE (USD)", "CBM / QTY", "CHARGE (USD)", "CURR."]],
    body: accounting, styles: tableStyle, headStyles: headStyle, ...openTable({ 0: "center", 2: "right", 3: "right", 4: "right", 5: "center" }),
    columnStyles: { 0: { cellWidth: 34, halign: "center", textColor: T.muted }, 1: { cellWidth: width - 344 }, 2: { cellWidth: 80, halign: "right" }, 3: { cellWidth: 90, halign: "right" }, 4: { cellWidth: 90, halign: "right", fontStyle: "bold" }, 5: { cellWidth: 50, halign: "center" } },
    rowPageBreak: "avoid",
  });
  y = endTable() + 18;

  // Reserve exactly the space needed for a compact payment / financial summary.
  y = ensure(y, 165);
  const sx = m + width - 228;
  text(`PAYMENT DETAILS - ${BUSINESS.invoicePaymentDetails.heading}`, m, y + 10, 8, T.navy, true);
  BUSINESS.invoicePaymentDetails.accounts.forEach((account, index) => {
    const ay = y + 30 + index * 28;
    text(account.method, m, ay, 8.5, T.navy, true);
    text(account.number, sx - 24, ay, 9, T.ink, true, "right");
    text(account.recipient, m, ay + 11, 7.5, T.muted);
  });
  text(BUSINESS.invoicePaymentDetails.reminder, m, y + 146, 7.5, T.muted);
  doc.setFillColor(T.surface); doc.roundedRect(sx, y, 228, 147, 4, 4, "F");
  const summary = [["Subtotal", data.subtotal], ["Tax", data.tax], ["Invoice total", data.total], ["Paid", data.amountPaid]] as const;
  summary.forEach(([label, amount], index) => {
    text(label, sx + 14, y + 21 + index * 23, 9, T.ink, index === 2);
    text(money(amount), w - m - 14, y + 21 + index * 23, 10, T.navy, index === 2, "right");
  });
  doc.setFillColor(T.navy); doc.roundedRect(sx, y + 106, 228, 41, 4, 4, "F");
  text("BALANCE DUE", sx + 14, y + 130, 8, T.paper, true);
  text(money(data.total - data.amountPaid), w - m - 14, y + 131, 13, T.paper, true, "right");
  y += 168;

  if (data.payments.length) {
    y = ensure(y, 66); text("PAYMENT HISTORY", m, y, 8, T.navy, true);
    autoTable(doc, { startY: y + 10, margin: tableMargin, head: [["Date", "Method", "Reference", "Amount (USD)"]],
      body: data.payments.map((p) => [dateText(p.date), p.method.replaceAll("_", " "), p.reference || "", p.amount.toFixed(2)]),
      styles: tableStyle, headStyles: headStyle, ...openTable({ 3: "right" }), columnStyles: { 3: { halign: "right" } }, rowPageBreak: "avoid" });
    y = endTable() + 20;
  }
  if (data.notes) {
    y = ensure(y, 48);
    autoTable(doc, { startY: y, margin: tableMargin, theme: "plain", body: [["NOTES"], [customerCargoText(data.notes)]], styles: { ...tableStyle, cellPadding: 4 }, didParseCell: (hook) => { if (hook.row.index === 0) hook.cell.styles.fontStyle = "bold"; } });
  }
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    if (page > 1) {
      text(BUSINESS.name, m, 36, 11, T.navy, true);
      text(`${data.number} | Continued`, w - m, 36, 9, T.muted, false, "right");
    }
    doc.setDrawColor(T.line); doc.line(m, h - 38, w - m, h - 38);
    text(`${data.number} | ${BUSINESS.domain.replace("https://", "")}`, m, h - 23, 7.5, T.muted);
    text(`Page ${page} of ${doc.getNumberOfPages()}`, w - m, h - 23, 7.5, T.muted, false, "right");
  }
  return doc;
}

let cachedLogo: Promise<string> | undefined;
function loadInvoiceLogo(): Promise<string> {
  cachedLogo ??= new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas"); canvas.width = 440; canvas.height = 440;
      const context = canvas.getContext("2d");
      if (!context) { reject(new Error("Could not prepare invoice logo")); return; }
      context.drawImage(image, 0, 0, 440, 440); resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => { cachedLogo = undefined; reject(new Error("NDL logo could not load. Please retry the invoice download.")); };
    image.src = logoAsset.url;
  });
  return cachedLogo;
}
/** Downloads the same branded document from staff and customer views. */
export async function downloadInvoicePdf(data: InvoicePdfData): Promise<string> {
  const doc = createInvoicePdf(data, await loadInvoiceLogo());
  const filename = `${data.number}.pdf`; doc.save(filename); return filename;
}
