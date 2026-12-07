import { api, unwrap } from "./client";

export interface AuditEvent {
  id: string;
  type: "INVENTORY_MOVEMENT" | "SALE" | "EMAIL";
  action: string;
  status: string;
  at: string;
  user: { id: string; name: string; role: string } | null;
  reviewedBy?: { id: string; name: string; role: string } | null;
  details: Record<string, unknown>;
}

export const auditApi = {
  recent: async (limit = 100): Promise<AuditEvent[]> => {
    const res = await api.get("/audit/recent", { params: { limit } });
    return unwrap<AuditEvent[]>(res);
  },
};
