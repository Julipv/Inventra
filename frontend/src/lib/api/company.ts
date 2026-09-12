import { api, unwrap } from "./client";

export interface Customer {
  id: string;
  companyId: string;
  name: string;
  idNumber: string | null;
  email: string | null;
  phone: string | null;
}

export interface Provider {
  id: string;
  companyId: string;
  name: string;
  nit: string | null;
  phone: string | null;
  email: string | null;
}

export const customersApi = {
  list: async (): Promise<Customer[]> => {
    const res = await api.get("/customers");
    return unwrap<Customer[]>(res);
  },
  create: async (data: Omit<Customer, "id" | "companyId">): Promise<Customer> => {
    const res = await api.post("/customers", data);
    return unwrap<Customer>(res);
  },
  update: async (id: string, data: Partial<Omit<Customer, "id" | "companyId">>): Promise<Customer> => {
    const res = await api.patch(`/customers/${id}`, data);
    return unwrap<Customer>(res);
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/customers/${id}`);
  },
};

export const providersApi = {
  list: async (): Promise<Provider[]> => {
    const res = await api.get("/providers");
    return unwrap<Provider[]>(res);
  },
  create: async (data: Omit<Provider, "id" | "companyId">): Promise<Provider> => {
    const res = await api.post("/providers", data);
    return unwrap<Provider>(res);
  },
  update: async (id: string, data: Partial<Omit<Provider, "id" | "companyId">>): Promise<Provider> => {
    const res = await api.patch(`/providers/${id}`, data);
    return unwrap<Provider>(res);
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/providers/${id}`);
  },
};
