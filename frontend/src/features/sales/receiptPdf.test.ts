import { describe, expect, it } from "vitest";
import type { Sale } from "$lib/api/sales";
import { receiptFileName, receiptPdf, receiptPdfBase64 } from "./receiptPdf";

const sale = {
  id: "s1",
  number: 1,
  createdAt: "2026-12-06T20:00:00.000Z",
  status: "COMPLETED",
  paymentMethod: "CASH",
  subtotal: "141000",
  total: "141190",
  discountTotal: "0",
  paidAmount: "150000",
  changeAmount: "8810",
  customer: { id: "c1", name: "Don Manolo", idNumber: "19337654" },
  items: [
    { id: "i1", quantity: "2", unitPrice: "70000", lineTotal: "140000", taxRate: 0, baseAmount: "140000", taxAmount: "0", product: { name: "Arroz bulto" } },
    { id: "i2", quantity: "1", unitPrice: "1190", lineTotal: "1190", taxRate: 19, baseAmount: "1000", taxAmount: "190", product: { name: "Gaseosa" } },
  ],
} as unknown as Sale;

const company = { name: "Tienda", nit: "900", address: null, phone: null, ivaResponsible: true };
const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("receiptPdf", () => {
  it("builds a real PDF for both layouts", () => {
    for (const layout of ["ticket", "letter"] as const) {
      expect(text(receiptPdf(sale, company, layout).slice(0, 5))).toBe("%PDF-");
    }
  });

  it("makes the ticket 80 mm wide and only as tall as its content", () => {
    const pdf = text(receiptPdf(sale, company, "ticket"));
    const [, w, h] = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf) ?? [];
    expect(Math.round((Number(w) / 72) * 25.4)).toBe(80);
    expect((Number(h) / 72) * 25.4).toBeLessThan(250);
  });

  it("keeps a short ticket 80 mm wide (not rotated)", () => {
    const pdf = text(receiptPdf({ ...sale, customer: null, items: [] } as Sale, null, "ticket"));
    const [, w, h] = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf) ?? [];
    expect(Math.round((Number(w) / 72) * 25.4)).toBe(80);
    expect(Number(h)).toBeLessThan(Number(w));
  });

  it("encodes the letter PDF as base64 for the email attachment", () => {
    expect(receiptPdfBase64(sale, company).startsWith(btoa("%PDF-").slice(0, 6))).toBe(true);
  });

  it("names the file after the sale number", () => {
    expect(receiptFileName(sale)).toMatch(/^Comprobante-[^\s/\\]+\.pdf$/);
  });
});
