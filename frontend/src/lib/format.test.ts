import { describe, expect, it } from "vitest";
import { taxBreakdown, taxSummary } from "./format";

describe("taxBreakdown", () => {
  it("groups lines by rate in ascending order and only lists rates present", () => {
    const rows = taxBreakdown([
      { taxRate: 19, baseAmount: "1000.00", taxAmount: "190.00" },
      { taxRate: 5, baseAmount: 2000, taxAmount: 100 },
      { taxRate: 19, baseAmount: "500", taxAmount: "95" },
    ]);
    expect(rows).toEqual([
      { rate: 5, base: 2000, tax: 100 },
      { rate: 19, base: 1500, tax: 285 },
    ]);
  });

  it("returns nothing for a sale without lines", () => {
    expect(taxBreakdown([])).toEqual([]);
  });
});

describe("taxSummary", () => {
  it("shows excluded sales as a base, without a $0 tax line", () => {
    expect(
      taxSummary([
        { taxRate: 0, baseAmount: 140000, taxAmount: 0 },
        { taxRate: 19, baseAmount: 1000, taxAmount: 190 },
      ]),
    ).toEqual([
      { label: "Excluido de IVA", amount: 140000 },
      { label: "Base gravada 19 %", amount: 1000 },
      { label: "IVA 19 %", amount: 190 },
    ]);
  });
});
