import { api, unwrap } from "./client";
import type { AuthUser } from "./auth";

export type ProductUnit = "UNIT" | "KG" | "BOX" | "PACK" | "BUNDLE";

export interface Product {
  id: string;
  companyId: string;
  providerId: string | null;
  name: string;
  code: string;
  category: string | null;
  unit: ProductUnit;
  price: string | number;
  isActive: boolean;
  createdAt: string;
  stocks?: Array<{ quantity: string | number; updatedAt: string }>;
  stock?: number;
  provider?: { name: string; phone: string | null } | null;
}

export interface ProductInput {
  name: string;
  code: string;
  category?: string;
  unit: ProductUnit;
  price: number;
  provider_id?: string | null;
}

export const productsApi = {
  list: async (includeInactive = false): Promise<Product[]> => {
    const res = await api.get("/products", { params: includeInactive ? { includeInactive: true } : {} });
    return unwrap<Product[]>(res);
  },
  get: async (id: string): Promise<Product> => {
    const res = await api.get(`/products/${id}`);
    return unwrap<Product>(res);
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
