import { invoke, isTauri } from "@tauri-apps/api/core";
import { configService } from "$lib/services/config";

/** Puertos de esta caja principal, leídos de C:\ProgramData\Ivystock\master.json. */
export interface MasterState {
  apiPort: number;
  pgPort: number | null;
  version: string;
  /** Puerto anterior si el servidor o la base cambiaron solos porque el suyo quedó ocupado. */
  apiPortMovedFrom: number | null;
  pgPortMovedFrom: number | null;
}

const localUrl = (port: number) => `http://127.0.0.1:${port}`;

// Prepara esta PC como Master (base de datos y servidor propios) y apunta la app a su servidor.
// En el navegador o en desarrollo no hay servidor empaquetado: se usa la dirección configurada.
export async function prepareMaster(): Promise<void> {
  if (!isTauri()) return;
  const state = await invoke<MasterState | null>("provision_master");
  if (state) configService.save({ apiBaseUrl: localUrl(state.apiPort) });
}

export async function masterState(): Promise<MasterState | null> {
  return isTauri() ? invoke<MasterState | null>("master_state") : null;
}

// Si el servidor de esta caja cambió de puerto, la app se apunta al nuevo. true si cambió.
export async function followMasterPort(): Promise<boolean> {
  const state = await masterState();
  if (!state || configService.load().apiBaseUrl === localUrl(state.apiPort)) return false;
  configService.save({ apiBaseUrl: localUrl(state.apiPort) });
  return true;
}

/** Cambia los puertos (pide permiso de administrador y reinicia los servicios de Ivystock). */
export async function changeMasterPorts(apiPort: number, pgPort: number): Promise<MasterState> {
  const state = await invoke<MasterState>("change_master_ports", { apiPort, pgPort });
  configService.save({ apiBaseUrl: localUrl(state.apiPort) });
  return state;
}
