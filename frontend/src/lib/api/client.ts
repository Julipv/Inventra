// Cliente HTTP central de Inventra. Configura axios con interceptor JWT,
// manejo uniforme de errores y helper tipado para respuestas del backend.

import axios, { type AxiosError, type AxiosInstance } from "axios";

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

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:3000";
const timeout = Number(import.meta.env.VITE_API_TIMEOUT) || 15000;

export const api: AxiosInstance = axios.create({
  baseURL,
  timeout,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers = config.headers ?? {};
    (config.headers as Record<string, string>).Authorization = `Bearer ${token}`;
  }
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

    const data = error.response?.data;
    const message = data?.message || error.message || "Error de red";
    const code = data?.code ?? null;
    return Promise.reject(new ApiError(message, error.response?.status || 0, code));
  }
);

export interface ApiEnvelope<T> {
  status: string;
  data: T;
}

export const unwrap = <T,>(response: { data: ApiEnvelope<T> }): T => response.data.data;
