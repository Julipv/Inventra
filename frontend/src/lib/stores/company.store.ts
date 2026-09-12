import { writable } from "svelte/store";
import { companiesApi, type Company } from "$lib/api";

interface CompanyState {
  current: Company | null;
  loading: boolean;
  error: string | null;
}

const state = writable<CompanyState>({ current: null, loading: false, error: null });

export const companyStore = {
  subscribe: state.subscribe,

  async load() {
    state.update((s) => ({ ...s, loading: true, error: null }));
    try {
      const company = await companiesApi.get();
      state.update((s) => ({ ...s, current: company, loading: false }));
      return company;
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo cargar la empresa";
      state.update((s) => ({ ...s, loading: false, error: message }));
      throw err;
    }
  },

  async update(name: string) {
    const company = await companiesApi.update({ name });
    state.update((s) => ({ ...s, current: company }));
    return company;
  },

  setCurrent(company: Company | null) {
    state.update((s) => ({ ...s, current: company }));
  },

  reset() {
    state.set({ current: null, loading: false, error: null });
  },
};
