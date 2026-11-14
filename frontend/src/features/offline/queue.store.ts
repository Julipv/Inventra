import { writable } from "svelte/store";
import { networkApi } from "$lib/api/network";
import { configService } from "$lib/services/config";
import { connectionStore } from "$lib/stores/connection.store";
import { offlineQueue, type QueuedSale } from "./queue";

const FLUSH_INTERVAL_MS = 30_000;

interface QueueState {
  pending: number;
  conflicts: number;
  flushing: boolean;
  lastSyncAt: string | null;
}

const state = writable<QueueState>({ pending: 0, conflicts: 0, flushing: false, lastSyncAt: null });

function refresh() {
  const sales = offlineQueue.list();
  const conflicts = sales.filter((s) => s.lastStatus === "CONFLICT").length;
  const pending = sales.length - conflicts;
  state.update((s) => ({ ...s, pending, conflicts }));
  connectionStore.setPending(pending);
}

async function flush() {
  state.update((s) => ({ ...s, flushing: true }));
  await offlineQueue.flush(networkApi.submitSync);
  state.update((s) => ({ ...s, flushing: false, lastSyncAt: new Date().toISOString() }));
  refresh();
}

export const queueStore = {
  subscribe: state.subscribe,
  flush,

  enqueue(data: QueuedSale["data"]) {
    const sale = offlineQueue.enqueue(data);
    refresh();
    return sale;
  },

  retry(idempotencyKey: string) {
    offlineQueue.retry(idempotencyKey);
    refresh();
    return flush();
  },

  discard(idempotencyKey: string) {
    offlineQueue.discard(idempotencyKey);
    refresh();
  },

  start() {
    if (configService.load().nodeRole !== "SECONDARY") return () => {};
    refresh();
    flush();
    const timer = setInterval(flush, FLUSH_INTERVAL_MS);
    window.addEventListener("online", flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", flush);
    };
  },
};
