import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SyncResult } from "$lib/api/network";

const sale = { userId: "u1", items: [{ productId: "p1", quantity: 1 }], paymentMethod: "CASH" };

function resultsFor(statuses: string[], keys: string[]): SyncResult {
  return {
    processed: keys.length,
    ok: 0,
    conflicts: 0,
    errors: 0,
    skipped: 0,
    results: keys.map((idempotencyKey, i) => ({
      idempotencyKey,
      status: statuses[i] as SyncResult["results"][number]["status"],
      reason: "motivo",
    })),
  };
}

async function freshQueue(store: Record<string, string>) {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
  });
  vi.resetModules();
  return (await import("./queue")).offlineQueue;
}

describe("offlineQueue", () => {
  let storage: Record<string, string>;
  beforeEach(() => {
    storage = {};
  });

  it("persists enqueued sales across a fresh module load", async () => {
    const first = await freshQueue(storage);
    const queued = first.enqueue(sale);
    const second = await freshQueue(storage);
    expect(second.list()).toEqual([queued]);
    expect(queued).toMatchObject({ type: "SALE", attempts: 0, lastStatus: "PENDING" });
  });

  it("keeps a caller-provided idempotency key so a sale that reached the server is not duplicated", async () => {
    const queue = await freshQueue(storage);
    expect(queue.enqueue(sale, "pos-key-123").idempotencyKey).toBe("pos-key-123");
  });

  it("removes OK, marks CONFLICT and keeps ERROR with attempts+1", async () => {
    const queue = await freshQueue(storage);
    const keys = [queue.enqueue(sale), queue.enqueue(sale), queue.enqueue(sale)].map((s) => s.idempotencyKey);
    await queue.flush(async () => resultsFor(["OK", "CONFLICT", "ERROR"], keys));
    const [conflict, error] = queue.list();
    expect(queue.list()).toHaveLength(2);
    expect(conflict).toMatchObject({ idempotencyKey: keys[1], lastStatus: "CONFLICT", lastReason: "motivo" });
    expect(error).toMatchObject({ idempotencyKey: keys[2], lastStatus: "ERROR", attempts: 1 });
  });

  it("does not resend conflicts until retried, and discard removes them", async () => {
    const queue = await freshQueue(storage);
    const { idempotencyKey } = queue.enqueue(sale);
    await queue.flush(async () => resultsFor(["CONFLICT"], [idempotencyKey]));
    const submit = vi.fn(async () => resultsFor(["OK"], [idempotencyKey]));
    await queue.flush(submit);
    expect(submit).not.toHaveBeenCalled();
    queue.retry(idempotencyKey);
    await queue.flush(submit);
    expect(queue.list()).toEqual([]);
    const other = queue.enqueue(sale);
    queue.discard(other.idempotencyKey);
    expect(queue.list()).toEqual([]);
  });

  it("keeps SKIPPED results as CONFLICT", async () => {
    const queue = await freshQueue(storage);
    const { idempotencyKey } = queue.enqueue(sale);
    await queue.flush(async () => resultsFor(["SKIPPED"], [idempotencyKey]));
    expect(queue.list()[0].lastStatus).toBe("CONFLICT");
  });

  it("throws when the sale cannot be persisted", async () => {
    const queue = await freshQueue(storage);
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    });
    expect(() => queue.enqueue(sale)).toThrow("No se pudo guardar la venta sin conexión");
  });

  it.each(["not json", '{"a":1}'])("treats unusable storage %s as empty", async (raw) => {
    const queue = await freshQueue({ "ivystock.offlineQueue": raw });
    expect(queue.list()).toEqual([]);
  });

  it("keeps the queue untouched when submit fails", async () => {
    const queue = await freshQueue(storage);
    queue.enqueue(sale);
    await queue.flush(async () => {
      throw new Error("offline");
    });
    expect(queue.list()[0]).toMatchObject({ attempts: 0, lastStatus: "PENDING" });
  });

  it("submits once for concurrent flush calls", async () => {
    const queue = await freshQueue(storage);
    const { idempotencyKey } = queue.enqueue(sale);
    const submit = vi.fn(async () => resultsFor(["OK"], [idempotencyKey]));
    await Promise.all([queue.flush(submit), queue.flush(submit)]);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("sends at most 200 operations per call", async () => {
    const queue = await freshQueue(storage);
    for (let i = 0; i < 201; i++) queue.enqueue(sale);
    const submit = vi.fn(async (ops: { idempotencyKey: string }[]) =>
      resultsFor(ops.map(() => "OK"), ops.map((o) => o.idempotencyKey)),
    );
    await queue.flush(submit);
    expect(submit.mock.calls.map(([ops]) => ops.length)).toEqual([200, 1]);
    expect(queue.list()).toEqual([]);
  });
});
