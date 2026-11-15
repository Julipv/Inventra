import { api, unwrap } from "./client";

export type PaymentMethod = "CASH" | "CARD" | "TRANSFER" | "MIXED" | "OTHER";

export interface SaleItemInput {
  productId: string;
  quantity: number;
}

export interface CreateSalePayload {
  idempotency_key: string;
  customer_id?: string;
  payment_method: PaymentMethod;
  items: SaleItemInput[];
  paid_amount?: number;
  notes?: string;
}

export interface Sale {
  id: string;
  companyId: string;
  total: string | number;
  subtotal: string | number;
  paidAmount?: string | number | null;
  changeAmount?: string | number | null;
  paymentMethod: PaymentMethod;
  status: "COMPLETED" | "VOIDED";
  createdAt: string;
  customer?: { id: string; name: string } | null;
  createdBy?: { id: string; name: string; role: string };
  items?: Array<{ id: string; productId: string; quantity: string | number; unitPrice: string | number; lineTotal: string | number }>;
}

export interface SalePage {
  items: Sale[];
  nextCursor: string | null;
}

export const salesApi = {
  create: async (payload: CreateSalePayload): Promise<Sale> => {
    const res = await api.post("/sales", payload);
    return unwrap<Sale>(res);
  },
  list: async (params: { limit?: number; cursor?: string; from?: string; to?: string } = {}): Promise<SalePage> => {
    const res = await api.get("/sales", { params });
    return unwrap<SalePage>(res);
  },
  get: async (id: string): Promise<Sale> => {
    const res = await api.get(`/sales/${id}`);
    return unwrap<Sale>(res);
  },
};
