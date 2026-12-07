import { api, unwrap } from "./client";
import type { ProductUnit, TaxRate } from "./products";

export interface SalesByDayPoint {
  day: string;
  gross: number;
  returns: number;
  net: number;
  count: number;
}

export interface TaxAmounts {
  base: number;
  tax: number;
  total: number;
}

export interface TaxSummary {
  rows: Array<TaxAmounts & { rate: TaxRate }>;
  returns: TaxAmounts;
  net: TaxAmounts;
  historic: { count: number; total: number };
}

export interface TopProduct {
  productId: string;
  name: string;
  code: string;
  unit: ProductUnit;
  quantity: number;
  revenue: number;
  /** Ganancia sin IVA según el costo del producto; null si el producto no tiene costo. */
  profit?: number | null;
}

export interface InventorySummary {
  totalSkus: number;
  outOfStock: number;
  totalValue: number;
  items: Array<{
    productId: string;
    name: string;
    code: string;
    quantity: number;
    price: number;
    value: number;
  }>;
}

export interface LowStockItem {
  id: string;
  name: string;
  code: string;
  unit: ProductUnit;
  quantity: number;
  /** Mínimo del producto, o el general si no tiene. */
  minStock?: number;
}

export const reportsApi = {
  salesByDay: async (params?: { from?: string; to?: string }): Promise<SalesByDayPoint[]> => {
    const res = await api.get("/reports/sales-by-day", { params });
    return unwrap<SalesByDayPoint[]>(res);
  },
  taxSummary: async (params?: { from?: string; to?: string }): Promise<TaxSummary> => {
    const res = await api.get("/reports/tax-summary", { params });
    return unwrap<TaxSummary>(res);
  },
  topProducts: async (params?: { from?: string; to?: string; limit?: number }): Promise<TopProduct[]> => {
    const res = await api.get("/reports/top-products", { params });
    return unwrap<TopProduct[]>(res);
  },
  inventorySummary: async (): Promise<InventorySummary> => {
    const res = await api.get("/reports/inventory-summary");
    return unwrap<InventorySummary>(res);
  },
  lowStock: async (threshold = 5): Promise<LowStockItem[]> => {
    const res = await api.get("/reports/low-stock", { params: { threshold } });
    return unwrap<LowStockItem[]>(res);
  },
};
