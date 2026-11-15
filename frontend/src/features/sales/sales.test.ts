import { describe, expect, it } from "vitest";
import { ApiError } from "$lib/api/client";
import { actionError, refundPreview, saleStatus } from "./sales";

const line = { quantity: "3", lineTotal: "1000.01", taxAmount: "159.67", returnedQuantity: 0, returnedAmount: 0, returnedTaxAmount: 0 };

describe("refundPreview", () => {
  it("refunds the proportional share of the line", () => {
    expect(refundPreview(line, 1)).toEqual({ amount: 333.34, taxAmount: 53.22 });
    expect(refundPreview({ ...line, quantity: "4", lineTotal: "10000", taxAmount: "1596.64" }, 1.5)).toEqual({
      amount: 3750,
      taxAmount: 598.74,
    });
  });

  it("gives the line's last return exactly the remainder", () => {
    const afterTwo = { ...line, returnedQuantity: 2, returnedAmount: 666.68, returnedTaxAmount: 106.44 };
    expect(refundPreview(afterTwo, 1)).toEqual({ amount: 333.33, taxAmount: 53.23 });
    expect(refundPreview(line, 3)).toEqual({ amount: 1000.01, taxAmount: 159.67 });
  });
});

describe("saleStatus", () => {
  it("marks completed sales with returns as partially returned", () => {
    expect(saleStatus({ status: "COMPLETED", _count: { returns: 0 } })).toBe("COMPLETED");
    expect(saleStatus({ status: "COMPLETED", _count: { returns: 1 } })).toBe("PARTIAL_RETURN");
    expect(saleStatus({ status: "VOIDED", _count: { returns: 0 } })).toBe("VOIDED");
  });
});

describe("actionError", () => {
  it("explains known conflict codes and falls back to the server message", () => {
    expect(actionError(new ApiError("x", 409, "CASH_SESSION_REQUIRED"), "f")).toBe("Abre tu caja antes de hacer un reintegro en efectivo.");
    expect(actionError(new ApiError("Venta no encontrada", 404), "f")).toBe("Venta no encontrada");
    expect(actionError("boom", "f")).toBe("f");
  });
});
