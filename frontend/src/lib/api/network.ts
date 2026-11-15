import { api, nodeApi, unwrap } from "./client";

export type NodeRole = "MASTER" | "SECONDARY";
export type NodeStatus = "ONLINE" | "OFFLINE" | "PAUSED";

export interface Node {
  id: string;
  companyId: string;
  name: string;
  role: NodeRole;
  endpoint: string | null;
  syncMode: string;
  status: NodeStatus;
  metadata: Record<string, unknown> | null;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
  tokenLastRotatedAt: string | null;
}

export interface NodeWithToken extends Node {
  token: string;
}

export interface SyncQueueEntry {
  id: string;
  nodeId: string | null;
  eventType: string;
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  attempts: number;
  lastError: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface SyncOperationResult {
  idempotencyKey: string;
  status: "OK" | "CONFLICT" | "ERROR" | "SKIPPED";
  code?: string;
  reason?: string;
  details?: unknown;
  result?: unknown;
}

export interface SyncResult {
  processed: number;
  ok: number;
  conflicts: number;
  errors: number;
  skipped: number;
  results: SyncOperationResult[];
}

export interface Discrepancy {
  id: string;
  kind: "NEGATIVE_STOCK" | "OLD_PRICE" | "INACTIVE_PRODUCT";
  detail: { quantity: number; stockAfter?: number; charged?: number; current?: number };
  createdAt: string;
  product: { name: string; code: string };
  sale: { id: string; createdAt: string; node: { name: string } | null };
}

export const networkApi = {
  discrepancies: async (): Promise<Discrepancy[]> => {
    const res = await api.get("/network/discrepancies");
    return unwrap<Discrepancy[]>(res);
  },
  resolveDiscrepancy: async (id: string): Promise<void> => {
    await api.patch(`/network/discrepancies/${id}/resolve`);
  },
  listNodes: async (): Promise<Node[]> => {
    const res = await api.get("/network/nodes");
    return unwrap<Node[]>(res);
  },
  createPairingCode: async (): Promise<{ code: string; expiresAt: string }> => {
    const res = await api.post("/network/pairing-codes");
    return unwrap<{ code: string; expiresAt: string }>(res);
  },
  registerNode: async (data: { name: string; role: NodeRole; endpoint?: string }): Promise<NodeWithToken> => {
    const res = await api.post("/network/nodes", data);
    return unwrap<NodeWithToken>(res);
  },
  getSelf: async (baseURL: string, nodeToken: string): Promise<Node> => {
    const res = await nodeApi.get("/network/nodes/self", { baseURL, headers: { "X-Node-Token": nodeToken } });
    return unwrap<Node>(res);
  },
  rotateToken: async (id: string): Promise<NodeWithToken> => {
    const res = await api.post(`/network/nodes/${id}/rotate-token`);
    return unwrap<NodeWithToken>(res);
  },
  heartbeat: async (
    id: string,
    data: { status?: NodeStatus; metadata?: Record<string, unknown> },
  ): Promise<Node> => {
    const res = await nodeApi.patch(`/network/nodes/${id}/heartbeat`, data);
    return unwrap<Node>(res);
  },
  pendingSync: async (): Promise<SyncQueueEntry[]> => {
    const res = await api.get("/network/sync/queue");
    return unwrap<SyncQueueEntry[]>(res);
  },
  processSync: async (): Promise<SyncQueueEntry[]> => {
    const res = await api.post("/network/sync/queue/process");
    return unwrap<SyncQueueEntry[]>(res);
  },
  submitSync: async (operations: unknown[]): Promise<SyncResult> => {
    const res = await nodeApi.post("/network/sync/submit", { operations });
    return unwrap<SyncResult>(res);
  },
};
