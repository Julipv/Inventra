import { beforeEach, describe, expect, it, vi } from "vitest";
import { discountLocalStock, readCatalog, saveCatalog } from "./catalog";
import type { Product } from "$lib/api/products";

const product = (id: string, quantity: number) =>
  ({ id, name: id, code: id, price: 1000, unit: "UNIT", stocks: [{ quantity, updatedAt: "" }] }) as unknown as Product;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});

describe("catálogo sin conexión", () => {
  it("guarda y lee la última copia", () => {
    saveCatalog([product("a", 5)], []);
    expect(readCatalog()?.products.map((p) => p.id)).toEqual(["a"]);
  });

  it("descuenta lo vendido y puede quedar negativo", () => {
    saveCatalog([product("a", 1), product("b", 4)], []);
    discountLocalStock([{ productId: "a", quantity: 2 }]);
    const stock = (id: string) => Number(readCatalog()?.products.find((p) => p.id === id)?.stocks?.[0].quantity);
    expect(stock("a")).toBe(-1);
    expect(stock("b")).toBe(4);
  });

  it("sin copia guardada devuelve null", () => {
    expect(readCatalog()).toBeNull();
  });
});
