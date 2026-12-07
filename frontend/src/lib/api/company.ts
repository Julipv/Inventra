import { api, unwrap } from "./client";

export interface Customer {
  id: string;
  companyId: string;
  name: string;
  idNumber: string | null;
  email: string | null;
  phone: string | null;
  /** Solo en el listado: cuántas ventas tiene asociadas. */
  _count?: { sales: number };
  /** Solo en el listado: lo que debe por ventas a crédito. */
  balance?: number;
}

export interface CustomerPayment {
  id: string;
  amount: string | number;
  method: "CASH" | "CARD" | "TRANSFER" | "OTHER";
  notes: string | null;
  createdAt: string;
  createdBy: { name: string };
}

export interface CustomerAccount {
  customer: Customer;
  balance: number;
  sales: Array<{
    id: string;
    number: number | null;
    numberPrefix: string | null;
    createdAt: string;
    total: string | number;
    returns: { total: string | number }[];
  }>;
  payments: CustomerPayment[];
}

export interface CustomerInput {
  name: string;
  idNumber?: string | null;
  phone?: string | null;
  email?: string | null;
}

export const customersApi = {
  list: async (): Promise<Customer[]> => {
    const res = await api.get("/customers");
    return unwrap<Customer[]>(res);
  },
  create: async (input: CustomerInput): Promise<Customer> => unwrap<Customer>(await api.post("/customers", input)),
  update: async (id: string, input: Partial<CustomerInput>): Promise<Customer> =>
    unwrap<Customer>(await api.patch(`/customers/${id}`, input)),
  remove: async (id: string): Promise<void> => {
    await api.delete(`/customers/${id}`);
  },
  account: async (id: string): Promise<CustomerAccount> => unwrap<CustomerAccount>(await api.get(`/customers/${id}/account`)),
  pay: async (id: string, input: { amount: number; method: CustomerPayment["method"]; notes?: string }): Promise<CustomerPayment> =>
    unwrap<CustomerPayment>(await api.post(`/customers/${id}/payments`, input)),
};

export interface Provider {
  id: string;
  name: string;
  nit: string | null;
  phone: string | null;
  email: string | null;
  _count?: { products: number };
}

export type ProviderInput = Partial<Pick<Provider, "nit" | "phone" | "email">> & { name: string };

export const providersApi = {
  list: async (): Promise<Provider[]> => unwrap<Provider[]>(await api.get("/providers")),
  create: async (input: ProviderInput): Promise<Provider> => unwrap<Provider>(await api.post("/providers", input)),
  update: async (id: string, input: Partial<ProviderInput>): Promise<Provider> =>
    unwrap<Provider>(await api.patch(`/providers/${id}`, input)),
  remove: async (id: string): Promise<void> => {
    await api.delete(`/providers/${id}`);
  },
};
