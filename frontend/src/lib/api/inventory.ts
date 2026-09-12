import { api, unwrap } from "./client";

export interface StockItem {
  quantity: string | number;
  product: { id: string; name: string; code: string; unit: string };
}

export type MovementType = "PURCHASE" | "SALE" | "LOSS" | "DAMAGE" | "RETURN" | "ADJUSTMENT";

export interface Movement {
  id: string;
  productId: string;
  type: MovementType;
  quantity: string | number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  notes: string | null;
  createdAt: string;
  approvedAt: string | null;
  unitPrice: string | number | null;
  product?: { id: string; name: string; code: string; unit: string };
  createdBy?: { id: string; name: string; role: string };
}

export const inventoryApi = {
  getStock: async (): Promise<StockItem[]> => {
    const res = await api.get("/inventory/stock");
    return unwrap<StockItem[]>(res);
  },
  createMovement: async (data: {
    product_id: string;
    type: MovementType;
    quantity: number;
    unit_price?: number;
    notes?: string;
  }): Promise<Movement> => {
    const res = await api.post("/inventory/movement", data);
    return unwrap<Movement>(res);
  },
  pendingMovements: async (): Promise<Movement[]> => {
    const res = await api.get("/inventory/movements/pending");
    return unwrap<Movement[]>(res);
  },
  approveMovement: async (id: string): Promise<Movement> => {
    const res = await api.patch(`/inventory/movement/${id}/approve`);
    return unwrap<Movement>(res);
  },
  rejectMovement: async (id: string): Promise<Movement> => {
    const res = await api.patch(`/inventory/movement/${id}/reject`);
    return unwrap<Movement>(res);
  },
};
