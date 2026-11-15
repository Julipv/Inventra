import { api, unwrap } from "./client";

export type UserRole = "ADMIN" | "SUPERVISOR" | "CASHIER" | "BILLETERA" | "WORKER";

export interface User {
  id: string;
  companyId: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface CreateUserPayload {
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

export const usersApi = {
  list: async (): Promise<User[]> => {
    const res = await api.get("/users");
    return unwrap<User[]>(res);
  },
  update: async (id: string, data: Partial<Pick<User, "name" | "username" | "email" | "role" | "isActive">>): Promise<User> => {
    const res = await api.patch(`/users/${id}`, data);
    return unwrap<User>(res);
  },
  activate: async (id: string): Promise<User> => {
    const res = await api.patch(`/users/${id}/activate`);
    return unwrap<User>(res);
  },
  deactivate: async (id: string): Promise<User> => {
    const res = await api.patch(`/users/${id}/deactivate`);
    return unwrap<User>(res);
  },
  resetPassword: async (id: string, password: string): Promise<User> => {
    const res = await api.patch(`/users/${id}/password`, { password });
    return unwrap<User>(res);
  },
};
