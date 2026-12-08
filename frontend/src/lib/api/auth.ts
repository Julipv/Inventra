import { api, tokenStore, unwrap } from "./client";

export interface AuthUser {
  id: string;
  companyId: string;
  name: string;
  username: string;
  email: string;
  role: "ADMIN" | "SUPERVISOR" | "CASHIER" | "BILLETERA" | "WORKER";
  isActive: boolean;
  createdAt: string;
}

export interface SetupPayload {
  company_name: string;
  admin_name: string;
  username: string;
  email: string;
  password: string;
  acceptTerms: true;
  termsVersion: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export const authApi = {
  async setup(payload: SetupPayload): Promise<AuthUser> {
    const res = await api.post("/auth/setup", payload);
    return unwrap<{ company: unknown; admin: AuthUser }>(res).admin;
  },

  async login(payload: LoginPayload): Promise<LoginResponse> {
    const res = await api.post("/auth/login", payload);
    const data = unwrap<LoginResponse>(res);
    tokenStore.set(data.token);
    return data;
  },

  async me(): Promise<AuthUser> {
    const res = await api.get("/auth/me");
    return unwrap<{ user: AuthUser }>(res).user;
  },

  // El servidor revoca las sesiones anteriores: el token nuevo reemplaza al actual.
  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<string> {
    const res = await api.patch("/auth/me/password", payload);
    const { token } = unwrap<{ token: string }>(res);
    tokenStore.set(token);
    return token;
  },

  async logout(): Promise<void> {
    try {
      await api.post("/auth/logout");
    } finally {
      tokenStore.clear();
    }
  },

  async register(payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    role: AuthUser["role"];
  }): Promise<AuthUser> {
    const res = await api.post("/auth/register", payload);
    return unwrap<AuthUser>(res);
  },
};

// Configuración inicial con una empresa ya existente: solo funciona desde la caja principal.
export const setupRecoveryApi = {
  existing: async (): Promise<{ exists: boolean; companyName?: string; canEmail?: boolean }> =>
    unwrap(await api.get("/auth/setup/existing")),
  start: async (email: string): Promise<{ via: "email" | "file" }> => unwrap(await api.post("/auth/setup/recover/start", { email })),
  finish: async (code: string, password: string): Promise<{ username: string }> =>
    unwrap(await api.post("/auth/setup/recover/finish", { code, password })),
  // Borrar puede tardar: antes se hace un respaldo de seguridad.
  reset: async (): Promise<{ safety: string }> =>
    unwrap(await api.post("/auth/setup/reset", { confirm: "BORRAR" }, { timeout: 15 * 60 * 1000 })),
};
