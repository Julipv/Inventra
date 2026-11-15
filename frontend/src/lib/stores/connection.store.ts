import { writable } from "svelte/store";
import { healthApi } from "$lib/api";
import { relocateMaster } from "$lib/services/discovery";

type Reachability = "checking" | "online" | "offline";

interface ConnectionState {
  master: Reachability;
  /** Operaciones del secundario aún no enviadas al Master (cola offline). */
  pending: number;
}

const POLL_MS = 30_000;

const state = writable<ConnectionState>({ master: "checking", pending: 0 });

async function check() {
  try {
    await healthApi.check();
    state.update((s) => ({ ...s, master: "online" }));
  } catch {
    // Secundaria: la Master pudo cambiar de IP; se busca de nuevo en la red y se reintenta.
    const moved = await relocateMaster().catch(() => false);
    state.update((s) => ({ ...s, master: moved ? "checking" : "offline" }));
    if (moved) return check();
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
