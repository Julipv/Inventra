// Cliente HTTP central de Inventra. Configura axios con interceptor JWT,
// manejo uniforme de errores y helper tipado para respuestas del backend.

import axios, { type AxiosError, type AxiosInstance } from "axios";
import { configService } from "$lib/services/config";

const TOKEN_STORAGE_KEY = "inventra.auth.token";

export const tokenStore = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  },
  set(token: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  },
  clear(): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  },
};

export interface ApiErrorPayload {
  status: string;
  message: string;
  code?: string | null;
}

export class ApiError extends Error {
  status: number;
  code: string | null;

  constructor(message: string, status: number, code: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const timeout = Number(import.meta.env.VITE_API_TIMEOUT) || 15000;

const toApiError = (error: AxiosError<ApiErrorPayload>): ApiError => {
  if (!error.response) return new ApiError("Sin conexion con el servidor", 0);
  const data = error.response.data;
  return new ApiError(data?.message || error.message, error.response.status, data?.code ?? null);
};

const createClient = (): AxiosInstance => {
  const instance = axios.create({
    timeout,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  // El servidor puede cambiarse en tiempo de ejecucion: la URL base se resuelve en cada peticion.
  instance.interceptors.request.use((config) => {
    config.baseURL ||= configService.load().apiBaseUrl;
    return config;
  });
  return instance;
};

export const api = createClient();

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    if (error.response?.status === 401) {
      tokenStore.clear();
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(toApiError(error));
  }
);

// Autentica como esta caja (sin sesion de usuario): un 401 nunca redirige al login.
export const nodeApi = createClient();

nodeApi.interceptors.request.use((config) => {
  const token = configService.load().nodeToken;
  if (token && !config.headers.has("X-Node-Token")) config.headers.set("X-Node-Token", token);
  return config;
});

nodeApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => Promise.reject(toApiError(error))
);

export interface ApiEnvelope<T> {
  status: string;
  data: T;
}

export const unwrap = <T,>(response: { data: ApiEnvelope<T> }): T => response.data.data;
