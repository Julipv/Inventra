import { api, unwrap } from "./client";
import type { ProductUnit } from "./products";

export interface StockItem {
  productId: string;
  quantity: string | number;
  product: { name: string; code: string; unit: ProductUnit };
}

export const MOVEMENT_TYPES = ["PURCHASE", "RETURN", "LOSS", "DAMAGE", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"] as const;

export type NewMovementType = (typeof MOVEMENT_TYPES)[number];
// El historial puede traer tipos previos a la separacion de ajustes y ventas del POS.
export type MovementType = NewMovementType | "SALE" | "ADJUSTMENT";

export const APPROVAL_TYPES: readonly MovementType[] = ["LOSS", "DAMAGE", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"];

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
  product?: { id: string; name: string; code: string; unit: ProductUnit };
  createdBy?: { id: string; name: string; role: string };
}

export const inventoryApi = {
  getStock: async (): Promise<StockItem[]> => {
    const res = await api.get("/inventory/stock");
    return unwrap<StockItem[]>(res);
  },
  createMovement: async (data: {
    product_id: string;
    type: NewMovementType;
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

export const countsApi = {
  // El servidor toma la cantidad del sistema al registrar: solo viaja lo contado.
  create: async (data: { items: Array<{ productId: string; physicalQuantity: number }>; notes?: string }): Promise<void> => {
    await api.post("/counts", data);
  },
};
