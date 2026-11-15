import { invoke, isTauri } from "@tauri-apps/api/core";
import { configService } from "$lib/services/config";

// Prepara esta PC como Master (base de datos y servidor propios) y apunta la app a su servidor.
// En el navegador o en desarrollo no hay servidor empaquetado: se usa la dirección configurada.
export async function prepareMaster(): Promise<void> {
  if (!isTauri()) return;
  const state = await invoke<{ apiPort: number } | null>("provision_master");
  if (state) configService.save({ apiBaseUrl: `http://localhost:${state.apiPort}` });
}
