import { api, unwrap } from "./client";
import type { PaymentMethod } from "./sales";

export interface CashSession {
  id: string;
  userId: string;
  status: "OPEN" | "CLOSED";
  openingAmount: string | number;
  openedAt: string;
  closedAt: string | null;
  countedCash: string | number | null;
  expectedCash: string | number | null;
  difference: string | number | null;
  notes: string | null;
  user?: { id: string; name: string };
}

export interface CashSummary {
  session: CashSession;
  byMethod: Record<PaymentMethod, { count: number; total: number }>;
  salesCount: number;
  salesTotal: number;
  taxTotal: number;
  refundsCash: number;
  refundsOther: number;
  /** Abonos de clientes a su deuda recibidos en esta caja. */
  creditPaymentsCash?: number;
  creditPaymentsOther?: number;
  expectedCash: number;
}

export interface CashSessionPage {
  items: CashSession[];
  nextCursor: string | null;
}

export const cashApi = {
  open: async (openingAmount: number): Promise<CashSession> => {
    const res = await api.post("/cash/open", { openingAmount });
    return unwrap<CashSession>(res);
  },
  current: async (): Promise<CashSession | null> => {
    const res = await api.get("/cash/current");
    return unwrap<CashSession | null>(res);
  },
  summary: async (id: string): Promise<CashSummary> => {
    const res = await api.get(`/cash/${id}/summary`);
    return unwrap<CashSummary>(res);
  },
  close: async (id: string, payload: { countedCash: number; notes?: string }): Promise<CashSession> => {
    const res = await api.post(`/cash/${id}/close`, payload);
    return unwrap<CashSession>(res);
  },
  list: async (params: { limit?: number; cursor?: string } = {}): Promise<CashSessionPage> => {
    const res = await api.get("/cash", { params });
    return unwrap<CashSessionPage>(res);
  },
};
