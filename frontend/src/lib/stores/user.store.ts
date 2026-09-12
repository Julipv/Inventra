import { writable } from "svelte/store";
import type { AuthUser } from "$lib/api/auth";

interface UserState {
  current: AuthUser | null;
}

const state = writable<UserState>({ current: null });

export const userStore = {
  subscribe: state.subscribe,
  setCurrent(user: AuthUser | null) {
    state.update((s) => ({ ...s, current: user }));
  },
};
