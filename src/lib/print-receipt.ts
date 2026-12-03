// Prints an NDL payment receipt in a new window (80mm-friendly, also fine on A4).
export type ReceiptLine = { invoice: string; amount: number; currency: string };
export type ReceiptData = {
  receiptNo: string;
  date: string;
  customerName: string;
  mark: string | null;
  method: string;
  reference: string | null;
  lines: ReceiptLine[];
  balance?: string | null;
  /** USD→GHS rate used on the day of payment; shows cedi equivalents. */
  fxRate?: number | null;
  /** Cedis actually handed over, when the customer paid in GHS. */
  receivedGhs?: number | null;
  balanceUsd?: number | null;
};

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const METHOD: Record<string, string> = { mobile_money: "Mobile Money", cash: "Cash", bank: "Bank transfer", card: "Card" };

export function receiptHtml(r: ReceiptData): string {
  const totals = r.lines.reduce<Record<string, number>>((a, l) => ((a[l.currency] = (a[l.currency] ?? 0) + l.amount), a), {});
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(r.receiptNo)}</title>
<style>body{font-family:Arial,sans-serif;width:72mm;margin:0 auto;padding:4mm;color:#0A2E5C;font-size:12px}
h1{font-size:16px;margin:0;color:#F58220}table{width:100%;border-collapse:collapse}td{padding:3px 0}
.r{text-align:right}hr{border:0;border-top:1px dashed #999;margin:6px 0}.b{font-weight:bold;font-size:14px}</style></head>
<body><h1>NDL Cargo</h1><div>Next Day Logistics · www.ndlgh.com</div><hr>
<div class="b">PAYMENT RECEIPT</div>
<div>No: ${esc(r.receiptNo)}</div><div>Date: ${esc(r.date)}</div>
<div>Customer: ${esc(r.customerName)}${r.mark ? ` (${esc(r.mark)})` : ""}</div>
<div>Method: ${esc(METHOD[r.method] ?? r.method)}${r.reference ? ` · Ref ${esc(r.reference)}` : ""}</div><hr>
<table>${r.lines.map((l) => `<tr><td>${esc(l.invoice)}</td><td class="r">${esc(l.currency)} ${l.amount.toFixed(2)}</td></tr>`).join("")}</table><hr>
${r.receivedGhs != null ? `<div class="b">Amount received: GHS ${r.receivedGhs.toFixed(2)}</div>` : ""}
${Object.entries(totals).map(([c, v]) => `<div class="b">${r.receivedGhs != null ? "Credited to bill" : "Paid"}: ${esc(c)} ${v.toFixed(2)}${r.fxRate && r.receivedGhs == null ? ` (≈ GHS ${(v * r.fxRate).toFixed(2)})` : ""}</div>`).join("")}
${r.fxRate ? `<div>Exchange rate: 1 USD = GHS ${r.fxRate}</div>` : ""}
${r.balance ? `<div>Balance remaining: ${esc(r.balance)}${r.fxRate && r.balanceUsd != null ? ` (≈ GHS ${(r.balanceUsd * r.fxRate).toFixed(2)})` : ""}</div>` : ""}
<hr><div>Thank you for shipping with NDL.</div><script>window.onload=()=>window.print()</script></body></html>`;
}

export function printReceipt(r: ReceiptData) {
  const w = window.open("", "_blank", "width=420,height=640");
  if (!w) return;
  w.document.write(receiptHtml(r));
  w.document.close();
}
