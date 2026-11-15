import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { writable } from "svelte/store";

// Estado de pantalla completa de la ventana de escritorio (en el navegador no aplica).
export const fullscreen = writable(false);

const sync = async () => fullscreen.set(await getCurrentWindow().isFullscreen());

export function watchFullscreen() {
  if (!isTauri()) return;
  sync();
  window.addEventListener("resize", sync);
  return () => window.removeEventListener("resize", sync);
}

export async function setFullscreen(on: boolean) {
  if (!isTauri()) return;
  await getCurrentWindow().setFullscreen(on);
  fullscreen.set(on);
}

// F11 alterna; Esc sale, salvo que haya un diálogo o ayuda abierta (Esc los cierra a ellos).
export function fullscreenKeys(event: KeyboardEvent) {
  let on = false;
  fullscreen.subscribe((v) => (on = v))();
  if (event.key === "F11") {
    event.preventDefault();
    setFullscreen(!on);
  } else if (event.key === "Escape" && on && !document.querySelector("dialog[open], :popover-open")) {
    setFullscreen(false);
  }
}
