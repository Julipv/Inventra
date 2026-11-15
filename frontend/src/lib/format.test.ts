import { describe, expect, it } from "vitest";
import { taxBreakdown } from "./format";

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
