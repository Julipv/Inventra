import { api, unwrap } from "./client";
import type { AuthUser } from "./auth";

export type ProductUnit = "UNIT" | "KG" | "BOX" | "PACK" | "BUNDLE";

export type TaxRate = 0 | 5 | 19;

export interface Product {
  id: string;
  companyId: string;
  providerId: string | null;
  name: string;
  code: string;
  category: string | null;
  unit: ProductUnit;
  price: string | number;
  /** Solo llega a administradores. */
  cost?: string | number | null;
  minStock?: string | number | null;
  taxRate: TaxRate;
  isActive: boolean;
  createdAt: string;
  stocks?: Array<{ quantity: string | number; updatedAt: string }>;
  provider?: { name: string; phone: string | null } | null;
}

export interface ProductInput {
  name: string;
  code: string;
  category?: string;
  unit: ProductUnit;
  price: number;
  taxRate: TaxRate;
  cost?: number | null;
  minStock?: number | null;
  providerId?: string | null;
}

export const productsApi = {
  list: async (includeInactive = false): Promise<Product[]> => {
    const res = await api.get("/products", { params: includeInactive ? { includeInactive: true } : {} });
    return unwrap<Product[]>(res);
  },
  create: async (data: ProductInput): Promise<Product> => {
    const res = await api.post("/products", data);
    return unwrap<Product>(res);
  },
  update: async (id: string, data: Partial<ProductInput> & { isActive?: boolean }): Promise<Product> => {
    const res = await api.patch(`/products/${id}`, data);
    return unwrap<Product>(res);
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/products/${id}`);
  },
};

export type { AuthUser };
