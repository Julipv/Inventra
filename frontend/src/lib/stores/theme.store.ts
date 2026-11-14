import { writable } from "svelte/store";
import { browser } from "$app/environment";

type ThemeName = "dark" | "light";
const STORAGE_KEY = "inventra.theme";

function storedTheme(): ThemeName {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

const state = writable<ThemeName>(browser ? storedTheme() : "dark");

if (browser) {
  state.subscribe((theme) => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Sin almacenamiento el tema dura solo esta sesion.
    }
  });
}

export const themeStore = {
  subscribe: state.subscribe,
  toggle: () => state.update((theme) => (theme === "dark" ? "light" : "dark")),
};
