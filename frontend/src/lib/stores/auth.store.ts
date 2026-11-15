import { errorMessage } from "$lib/format";
import { writable, get } from "svelte/store";
import { browser } from "$app/environment";
import { authApi, type AuthUser } from "$lib/api/auth";
import { tokenStore } from "$lib/api/client";

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  status: "idle" | "loading" | "authenticated" | "unauthenticated" | "error";
  error: string | null;
}

const initial: AuthState = {
  token: null,
  user: null,
  status: "idle",
  error: null,
};

const state = writable<AuthState>(initial);

export const authStore = {
  subscribe: state.subscribe,

  async bootstrap() {
    if (!browser) return;
    const token = tokenStore.get();
    if (!token) {
      state.update((s) => ({ ...s, status: "unauthenticated" }));
      return;
    }
    state.update((s) => ({ ...s, token, status: "loading" }));
    try {
      const user = await authApi.me();
      state.set({ token, user, status: "authenticated", error: null });
    } catch {
      // Solo un 401 inválida el token y el interceptor ya lo borra; sin red se conserva.
      state.set({ ...initial, status: "unauthenticated" });
    }
  },

  async login(username: string, password: string) {
    state.update((s) => ({ ...s, status: "loading", error: null }));
    try {
      const { token, user } = await authApi.login({ username, password });
      state.set({ token, user, status: "authenticated", error: null });
      return user;
    } catch (err) {
      const message = errorMessage(err, "No se pudo iniciar sesión");
      state.update((s) => ({ ...s, status: "error", error: message }));
      throw err;
    }
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const token = await authApi.changePassword({ currentPassword, newPassword });
    state.update((s) => ({ ...s, token }));
  },

  async logout() {
    try {
      await authApi.logout();
    } finally {
      state.set({ ...initial, status: "unauthenticated" });
    }
  },

  current(): AuthState {
    return get(state);
  },
};
