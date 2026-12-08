import { invoke, isTauri } from "@tauri-apps/api/core";
import { configService } from "$lib/services/config";
import { followMasterPort } from "$lib/services/provision";

export interface FoundMaster {
  url: string;
  address: string;
  masterId: string;
}

export interface PairResult {
  token: string;
  masterId: string;
  node: { id: string; name: string };
}

const enc = (text: string) => new TextEncoder().encode(text);
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Escucha los anuncios de la Master en la red local (solo en la app de escritorio).
export async function discoverMasters(timeoutMs = 4000): Promise<FoundMaster[]> {
  if (!isTauri()) return [];
  const found = await invoke<{ address: string; port: number; masterId: string }[]>("discover_masters", { timeoutMs });
  return found.map((m) => ({ url: `http://${m.address}:${m.port}`, address: m.address, masterId: m.masterId }));
}

// Redes conectadas que Windows tiene como "Pública" (el firewall bloquea ahí a Ivystock). null: no se sabe.
export async function publicNetworks(): Promise<string[] | null> {
  if (!isTauri()) return null;
  return invoke<string[] | null>("public_networks").catch(() => null);
}

export const openNetworkSettings = () => invoke("open_network_settings");

// HMAC-SHA256 con clave sha256(token): lo mismo que firma la Master (ver network.service proveIdentity).
export async function expectedProof(token: string, nonce: string): Promise<string> {
  const key = hex(await crypto.subtle.digest("SHA-256", enc(token)));
  const hmacKey = await crypto.subtle.importKey("raw", enc(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", hmacKey, enc(nonce)));
}

// Peticiones sin token: a una Master aún no verificada nunca se le envía el token de la caja.
async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = await res.json().catch(() => null);
  if (!res.ok) throw new Error(payload?.message ?? "La caja principal no respondió");
  return payload.data as T;
}

export async function isGenuineMaster(url: string, nodeId: string, token: string): Promise<boolean> {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  try {
    const { proof } = await postJson<{ proof: string }>(`${url}/network/proof`, { nodeId, nonce });
    return proof === (await expectedProof(token, nonce));
  } catch {
    return false;
  }
}

export const pairWithMaster = (url: string, code: string, name: string) =>
  postJson<PairResult>(`${url}/network/pair`, { code, name });

// Si la Master cambió de IP, la encuentra de nuevo por su identificador y guarda la nueva dirección.
export async function relocateMaster(): Promise<boolean> {
  const config = configService.load();
  // Caja principal: si su servidor cambió de puerto (el suyo quedó ocupado), se sigue el nuevo.
  if (config.nodeRole === "MASTER") return followMasterPort();
  if (config.nodeRole !== "SECONDARY" || !config.masterId || !config.nodeId || !config.nodeToken) return false;
  for (const master of await discoverMasters()) {
    if (master.masterId !== config.masterId) continue;
    if (!(await isGenuineMaster(master.url, config.nodeId, config.nodeToken))) continue;
    if (master.url !== config.apiBaseUrl) configService.save({ apiBaseUrl: master.url });
    return true;
  }
  return false;
}
