import type { AuthUser } from "$lib/api/auth";

// Usuarios que ya entraron en esta caja: permite entrar sin la Master.
// Se guarda solo un verificador PBKDF2 con sal, nunca la contraseña.
const STORAGE_KEY = "ivystock.offlineUsers";
const ITERATIONS = 150_000;

interface Entry {
  user: AuthUser;
  salt: string;
  verifier: string;
  at: string;
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (text: string) => new Uint8Array(text.match(/../g)!.map((h) => parseInt(h, 16)));

async function derive(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return hex(new Uint8Array(bits));
}

function read(): Record<string, Entry> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export async function rememberLogin(username: string, password: string, user: AuthUser) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const entries = read();
  entries[username.trim().toLowerCase()] = { user, salt: hex(salt), verifier: await derive(password, salt), at: new Date().toISOString() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Sin espacio: esta caja simplemente no permitirá entrar sin conexión.
  }
}

export async function verifyOffline(username: string, password: string): Promise<AuthUser | null> {
  const entry = read()[username.trim().toLowerCase()];
  if (!entry) return null;
  return (await derive(password, fromHex(entry.salt))) === entry.verifier ? entry.user : null;
}

// Quien entró por última vez: al reabrir la app sin conexión sigue su sesión.
export function lastOfflineUser(): AuthUser | null {
  const entries = Object.values(read()).sort((a, b) => b.at.localeCompare(a.at));
  return entries[0]?.user ?? null;
}
