import { errorMessage } from "$lib/format";
import { writable } from "svelte/store";
import { networkApi, type Node } from "$lib/api/network";

interface NetworkState {
  nodes: Node[];
  loading: boolean;
  error: string | null;
}

const state = writable<NetworkState>({ nodes: [], loading: false, error: null });

export const networkStore = {
  subscribe: state.subscribe,

  async load() {
    state.update((s) => ({ ...s, loading: true, error: null }));
    try {
      const nodes = await networkApi.listNodes();
      state.update((s) => ({ ...s, nodes, loading: false }));
    } catch (err) {
      const message = errorMessage(err, "No se pudieron cargar los nodos");
      state.update((s) => ({ ...s, loading: false, error: message }));
    }
  },

  upsert(node: Node) {
    state.update((s) => {
      const idx = s.nodes.findIndex((n) => n.id === node.id);
      const nodes = idx >= 0 ? s.nodes.map((n) => (n.id === node.id ? node : n)) : [...s.nodes, node];
      return { ...s, nodes };
    });
  },
};
