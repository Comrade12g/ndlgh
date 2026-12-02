import { describe, expect, it } from "bun:test";
import { createInvoicePdf } from "./invoicePdf";

const invoice = {
  number: "NDL-TEST", currency: "USD", subtotal: 100, tax: 0, total: 100,
  amountPaid: 0, status: "sent", issueDate: "2026-11-27", dueDate: null,
  notes: null, customer: { fullName: "Test Customer", phone: null, shippingMark: "ND0146" },
  items: [{ description: "Freight", qty: 1, unitPrice: 100, amount: 100 }], payments: [],
};

describe("invoice payment instructions", () => {
  it("rejects Cedis invoices", () => {
    expect(() => createInvoicePdf({ ...invoice, currency: "GHS" })).toThrow("USD");
  });
  it("includes the exact GCB account supplied by the owner", () => {
    expect(createInvoicePdf(invoice).output()).toContain("1011102197043");
  });
  it("includes the exact GTBank account supplied by the owner", () => {
    expect(createInvoicePdf(invoice).output()).toContain("1201001013834");
  });
  it("includes MTN MoMo number and its distinct recipient", () => {
    const pdf = createInvoicePdf(invoice).output();
    expect(pdf).toContain("0552915283");
    expect(pdf).toContain("Korku Selasi");
  });
  it("includes the exact Telecel Cash number supplied by the owner", () => {
    expect(createInvoicePdf(invoice).output()).toContain("0500229352");
  });
  it("keeps invoice amounts and recorded payments unchanged", () => {
    const before = structuredClone(invoice);
    createInvoicePdf(invoice);
    expect(invoice).toEqual(before);
    expect(invoice.total).toBe(100);
    expect(invoice.amountPaid).toBe(0);
  });
  it("keeps payment instructions readable on long invoices", () => {
    const doc = createInvoicePdf({ ...invoice, items: Array.from({ length: 70 }, () => invoice.items[0]).filter((item) => item !== undefined) });
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const pages = doc.internal.pages as unknown as Record<number, string[]>;
    const lastPage = pages[doc.getNumberOfPages()]?.join("\n") ?? "";
    expect(lastPage).toContain("1011102197043");
    expect(lastPage).toContain("0500229352");
  });
});