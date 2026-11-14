import { writable } from "svelte/store";
import { healthApi } from "$lib/api";

type Reachability = "checking" | "online" | "offline";

interface ConnectionState {
  master: Reachability;
  /** Operaciones del secundario aun no enviadas al Master (la cola llega en F3). */
  pending: number;
}

const POLL_MS = 30_000;

const state = writable<ConnectionState>({ master: "checking", pending: 0 });

async function check() {
  try {
    await healthApi.check();
    state.update((s) => ({ ...s, master: "online" }));
  } catch {
    state.update((s) => ({ ...s, master: "offline" }));
  }
}

export const connectionStore = {
  subscribe: state.subscribe,
  watch() {
    check();
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  },
  setPending: (pending: number) => state.update((s) => ({ ...s, pending })),
};
