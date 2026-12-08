import { api, unwrap } from "./client";
import type { ProductUnit } from "./products";

export interface StockItem {
  productId: string;
  quantity: string | number;
  product: {
    name: string;
    code: string;
    unit: ProductUnit;
    cost?: string | number | null;
    providerId?: string | null;
    _count?: { movements: number };
  };
}

export const MOVEMENT_TYPES = ["PURCHASE", "RETURN", "LOSS", "DAMAGE", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"] as const;

export type NewMovementType = (typeof MOVEMENT_TYPES)[number];
// El historial puede traer tipos previos a la separación de ajustes y ventas del POS.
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
  providerId?: string | null;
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
    provider_id?: string;
    update_cost?: boolean;
    notes?: string;
  }): Promise<Movement> => {
    const res = await api.post("/inventory/movement", data);
    return unwrap<Movement>(res);
  },
  // Último precio que cobró el proveedor por el producto; sin historial, el costo del producto.
  lastCost: async (productId: string, providerId?: string): Promise<{ unitPrice: number | null; source: "provider" | "product" }> => {
    const res = await api.get("/inventory/last-cost", { params: { product_id: productId, provider_id: providerId } });
    return unwrap<{ unitPrice: number | null; source: "provider" | "product" }>(res);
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

export interface CountSummary {
  id: string;
  status: Movement["status"];
  notes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  createdBy: { id: string; name: string };
  reviewedBy: { id: string; name: string } | null;
  _count: { items: number };
}

export interface CountItem {
  id: string;
  systemQuantity: string | number;
  physicalQuantity: string | number;
  difference: string | number;
  product: { id: string; name: string; code: string; unit: ProductUnit };
}

export interface CountDetail extends CountSummary {
  items: CountItem[];
}

export const countsApi = {
  // El servidor toma la cantidad del sistema al registrar: solo viaja lo contado.
  create: async (data: { items: Array<{ productId: string; physicalQuantity: number }>; notes?: string }): Promise<{ status: Movement["status"] }> => {
    return unwrap<{ status: Movement["status"] }>(await api.post("/counts", data));
  },
  list: async (): Promise<CountSummary[]> => {
    const res = await api.get("/counts");
    return unwrap<CountSummary[]>(res);
  },
  get: async (id: string): Promise<CountDetail> => {
    const res = await api.get(`/counts/${id}`);
    return unwrap<CountDetail>(res);
  },
  approve: async (id: string): Promise<void> => {
    await api.patch(`/counts/${id}/approve`);
  },
  reject: async (id: string, reason: string): Promise<void> => {
    await api.patch(`/counts/${id}/reject`, { reason });
  },
};
