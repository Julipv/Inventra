import { beforeEach, describe, expect, it, vi } from "vitest";
import { lastOfflineUser, rememberLogin, verifyOffline } from "./offlineAuth";
import type { AuthUser } from "$lib/api/auth";

const user = { id: "u1", username: "caja1", name: "Caja 1", role: "CASHIER" } as AuthUser;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});

describe("inicio de sesión sin conexión", () => {
  it("acepta la contraseña de un usuario que ya entró en esta caja", async () => {
    await rememberLogin("caja1", "secreta-123", user);
    expect((await verifyOffline("CAJA1", "secreta-123"))?.id).toBe("u1");
    expect(lastOfflineUser()?.id).toBe("u1");
  });

  it("rechaza una contraseña incorrecta", async () => {
    await rememberLogin("caja1", "secreta-123", user);
    expect(await verifyOffline("caja1", "otra")).toBeNull();
  });

  it("rechaza a quien nunca entró en esta caja", async () => {
    expect(await verifyOffline("nadie", "secreta-123")).toBeNull();
  });
});
