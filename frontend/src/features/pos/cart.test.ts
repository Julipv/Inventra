import { describe, expect, it } from "vitest";
import type { Product } from "$lib/api/products";
import {
  addProduct,
  emptyCart,
  findByCode,
  markSubmitted,
  quickCashAmounts,
  refreshStock,
  rejectSubmit,
  removeLine,
  setDiscount,
  setQty,
  totals,
} from "./cart";

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: "p1",
    companyId: "c1",
    providerId: null,
    name: "Arroz Diana 500 g",
    code: "7702001001234",
    category: null,
    unit: "UNIT",
    price: "2500",
    taxRate: 19,
    isActive: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    stocks: [{ quantity: "10", updatedAt: "2026-11-01T00:00:00.000Z" }],
    ...overrides,
  };
}

describe("cart", () => {
  it("adding the same product twice yields one line with quantity 2", () => {
    const cart = addProduct(addProduct(emptyCart(), product()), product());
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].quantity).toBe(2);
  });

  it("caps quantity at available stock", () => {
    let cart = emptyCart();
    for (let i = 0; i < 4; i++) cart = addProduct(cart, product({ stocks: [{ quantity: "3", updatedAt: "" }] }));
    expect(cart.lines[0].quantity).toBe(3);
    expect(setQty(cart, "p1", 99).lines[0].quantity).toBe(3);
  });

  it("does not add a product without stock", () => {
    expect(addProduct(emptyCart(), product({ stocks: [] })).lines).toHaveLength(0);
  });

  it("creates the idempotency key with the first line and keeps it", () => {
    const first = addProduct(emptyCart(), product());
    expect(first.idempotencyKey).toMatch(/^.{8,100}$/);
    const second = addProduct(first, product({ id: "p2", code: "B" }));
    expect(second.lines).toHaveLength(2);
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
    expect(removeLine(second, "p1").idempotencyKey).toBe(first.idempotencyKey);
  });

  it("removing the last line resets the cart and its key", () => {
    const cart = addProduct(emptyCart(), product());
    expect(removeLine(cart, "p1")).toEqual(emptyCart());
  });

  it("mints a fresh key when a submitted cart is changed", () => {
    const attempted = markSubmitted(addProduct(addProduct(emptyCart(), product()), product({ id: "p2" })));
    const key = attempted.idempotencyKey;
    for (const changed of [
      addProduct(attempted, product({ id: "p3" })),
      setQty(attempted, "p1", 2),
      removeLine(attempted, "p2"),
    ]) {
      expect(changed.idempotencyKey).not.toBe(key);
      expect(changed.submitAttempted).toBe(false);
    }
  });

  it("keeps the key when an unchanged cart is retried", () => {
    const attempted = markSubmitted(addProduct(emptyCart(), product()));
    expect(markSubmitted(attempted).idempotencyKey).toBe(attempted.idempotencyKey);
    expect(setQty(attempted, "p1", 1)).toBe(attempted);
  });

  it("mints a fresh key after a definitive rejection", () => {
    const attempted = markSubmitted(addProduct(emptyCart(), product()));
    const rejected = rejectSubmit(attempted);
    expect(rejected.idempotencyKey).not.toBe(attempted.idempotencyKey);
    expect(rejected).toMatchObject({ submitAttempted: false, lines: attempted.lines });
  });

  it("setQty keeps two decimals and ignores non-positive values", () => {
    const cart = addProduct(emptyCart(), product({ unit: "KG" }));
    expect(setQty(cart, "p1", 1.256).lines[0].quantity).toBe(1.26);
    expect(setQty(cart, "p1", 0).lines[0].quantity).toBe(1);
    expect(setQty(cart, "p1", Number.NaN).lines[0].quantity).toBe(1);
  });

  it("totals sums line prices and counts lines", () => {
    let cart = addProduct(emptyCart(), product());
    cart = setQty(addProduct(cart, product({ id: "p2", price: 1200 })), "p1", 3);
    expect(totals(cart)).toEqual({ subtotal: 8700, discount: 0, items: 2 });
  });

  it("findByCode matches the exact code, case-insensitive", () => {
    const products = [product(), product({ id: "p2", code: "ABC-1" })];
    expect(findByCode(products, "7702001001234")?.id).toBe("p1");
    expect(findByCode(products, " abc-1 ")?.id).toBe("p2");
    expect(findByCode(products, "770200100123")).toBeUndefined();
  });

  it("quickCashAmounts offers exact plus deduped round-ups", () => {
    expect(quickCashAmounts(8700)).toEqual([8700, 9000, 10000, 20000, 50000]);
    expect(quickCashAmounts(20000)).toEqual([20000, 50000]);
  });
});

describe("setDiscount", () => {
  const coffee = product({ price: 1000, stocks: [{ quantity: 10, updatedAt: "" }] });

  it("subtracts the discount from the total and caps it at the line value", () => {
    let cart = addProduct(emptyCart(), coffee);
    cart = setQty(cart, "p1", 2);
    cart = setDiscount(cart, "p1", 300);
    expect(totals(cart)).toEqual({ subtotal: 1700, discount: 300, items: 1 });
    cart = setDiscount(cart, "p1", 5000);
    expect(cart.lines[0].discount).toBe(2000);
  });

  it("lowers the discount when the quantity goes down", () => {
    let cart = setQty(addProduct(emptyCart(), coffee), "p1", 3);
    cart = setDiscount(cart, "p1", 2500);
    cart = setQty(cart, "p1", 2);
    expect(cart.lines[0].discount).toBe(2000);
  });
});

describe("refreshStock", () => {
  it("updates the stock of cart lines without touching quantities or the sale key", () => {
    const cart = addProduct(emptyCart(), product());
    const fresh = refreshStock(cart, [product({ stocks: [{ quantity: "3", updatedAt: "" }] })]);
    expect(fresh.lines[0]).toMatchObject({ quantity: 1, stock: 3 });
    expect(fresh.idempotencyKey).toBe(cart.idempotencyKey);
  });

  it("caps quantities at the refreshed stock", () => {
    const cart = refreshStock(addProduct(emptyCart(), product()), [product({ stocks: [{ quantity: "2", updatedAt: "" }] })]);
    expect(setQty(cart, "p1", 70).lines[0].quantity).toBe(2);
  });
});
