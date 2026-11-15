import { writable } from "svelte/store";
import { networkApi } from "$lib/api/network";
import { configService } from "$lib/services/config";
import { connectionStore } from "$lib/stores/connection.store";
import { offlineQueue, type QueuedSale } from "./queue";

const FLUSH_INTERVAL_MS = 30_000;

interface QueueState {
  pending: number;
  conflicts: QueuedSale[];
  flushing: boolean;
  lastSyncAt: string | null;
}

const state = writable<QueueState>({ pending: 0, conflicts: [], flushing: false, lastSyncAt: null });

function refresh() {
  const sales = offlineQueue.list();
  const conflicts = sales.filter((s) => s.lastStatus === "CONFLICT");
  const pending = sales.length - conflicts.length;
  state.update((s) => ({ ...s, pending, conflicts }));
  connectionStore.setPending(pending);
}

async function flush() {
  state.update((s) => ({ ...s, flushing: true }));
  const synced = await offlineQueue.flush(networkApi.submitSync);
  state.update((s) => ({ ...s, flushing: false, lastSyncAt: synced ? new Date().toISOString() : s.lastSyncAt }));
  refresh();
}

let stop: (() => void) | null = null;

export const queueStore = {
  subscribe: state.subscribe,
  flush,

  enqueue(data: QueuedSale["data"], idempotencyKey?: string) {
    const sale = offlineQueue.enqueue(data, idempotencyKey);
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
    if (stop) return stop;
    refresh();
    flush();
    const timer = setInterval(flush, FLUSH_INTERVAL_MS);
    window.addEventListener("online", flush);
    stop = () => {
      clearInterval(timer);
      window.removeEventListener("online", flush);
      stop = null;
    };
    return stop;
  },
};
