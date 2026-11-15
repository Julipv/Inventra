import { normalizeApiUrl } from "$lib/services/config";
import { api, unwrap } from "./client";
import { customersApi, providersApi, type Customer, type Provider } from "./company";

export { customersApi, providersApi };
export type { Customer, Provider };

export interface Company {
  id: string;
  name: string;
  createdAt: string;
}

export const companiesApi = {
  get: async (): Promise<Company> => {
    const res = await api.get("/companies/me");
    return unwrap<Company>(res);
  },
  update: async (data: { name: string }): Promise<Company> => {
    const res = await api.patch("/companies/me", data);
    return unwrap<Company>(res);
  },
};

export interface HealthResponse {
  status: string;
  database: string;
}

export const healthApi = {
  check: async (baseURL?: string): Promise<HealthResponse> => {
    const res = await api.get("/health", { baseURL, timeout: 5000 });
    return res.data;
  },
};

// Una direccion solo se guarda si el servidor responde: devuelve la URL normalizada o falla con el motivo.
export async function reachServer(rawUrl: string): Promise<string> {
  const url = normalizeApiUrl(rawUrl);
  if (!url) throw new Error("Ingresa la direccion del servidor");
  try {
    await healthApi.check(url);
  } catch {
    throw new Error(`No se puede conectar con el servidor en ${url}`);
  }
  return url;
}
