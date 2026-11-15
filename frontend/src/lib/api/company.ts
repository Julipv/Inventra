import { api, unwrap } from "./client";

export interface Customer {
  id: string;
  companyId: string;
  name: string;
  idNumber: string | null;
  email: string | null;
  phone: string | null;
}

export const customersApi = {
  list: async (): Promise<Customer[]> => {
    const res = await api.get("/customers");
    return unwrap<Customer[]>(res);
  },
};
