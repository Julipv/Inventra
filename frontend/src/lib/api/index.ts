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
