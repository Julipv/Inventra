import { writable } from "svelte/store";
import { browser } from "$app/environment";

type ThemeName = "dark" | "light";
const STORAGE_KEY = "inventra.theme";

function detectInitial(): ThemeName {
  if (!browser) return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY) as ThemeName | null;
  if (stored === "dark" || stored === "light") return stored;
  return "dark";
}

function applyTheme(theme: ThemeName) {
  if (!browser) return;
  document.documentElement.dataset.theme = theme === "light" ? "light" : "";
  window.localStorage.setItem(STORAGE_KEY, theme);
}

const state = writable<ThemeName>(detectInitial());

export const themeStore = {
  subscribe: state.subscribe,
  set(theme: ThemeName) {
    applyTheme(theme);
    state.set(theme);
  },
  toggle() {
    state.update((current) => {
      const next: ThemeName = current === "dark" ? "light" : "dark";
      applyTheme(next);
      return next;
    });
  },
  init() {
    state.subscribe((value) => applyTheme(value))();
  },
};
