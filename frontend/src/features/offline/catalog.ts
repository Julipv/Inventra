import type { Customer } from "$lib/api";
import type { Product } from "$lib/api/products";

// Última copia del catálogo en la caja: con ella se vende si la Master no responde.
const STORAGE_KEY = "ivystock.catalogCache";

export interface CatalogCache {
  products: Product[];
  customers: Customer[];
  savedAt: string;
}

export function readCatalog(): CatalogCache | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return parsed && Array.isArray(parsed.products) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCatalog(products: Product[], customers: Customer[], savedAt = new Date().toISOString()) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, customers, savedAt }));
  } catch {
    // Sin espacio en disco: se sigue con la copia anterior.
  }
}

// Lo vendido sin conexión se descuenta de la copia (puede quedar negativo: se señala al sincronizar).
export function discountLocalStock(items: { productId: string; quantity: number }[]) {
  const cache = readCatalog();
  if (!cache) return;
  const sold = new Map(items.map((i) => [i.productId, i.quantity]));
  const products = cache.products.map((p) => {
    const qty = sold.get(p.id);
    if (qty === undefined) return p;
    const current = (p.stocks ?? []).reduce((sum, s) => sum + Number(s.quantity), 0);
    return { ...p, stocks: [{ quantity: current - qty, updatedAt: new Date().toISOString() }] };
  });
  saveCatalog(products, cache.customers, cache.savedAt);
}
