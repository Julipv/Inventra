import { errorMessage } from "$lib/format";
import { writable } from "svelte/store";
import { companiesApi, type Company, type CompanyInput } from "$lib/api";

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
      const message = errorMessage(err, "No se pudo cargar la empresa");
      state.update((s) => ({ ...s, loading: false, error: message }));
      throw err;
    }
  },

  async update(data: CompanyInput) {
    const company = await companiesApi.update(data);
    state.update((s) => ({ ...s, current: company }));
    return company;
  },
};
