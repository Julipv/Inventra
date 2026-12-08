import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});
const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke: (...args: unknown[]) => invoke(...args) }));

const { followMasterPort } = await import("./provision");
const { configService } = await import("$lib/services/config");

describe("followMasterPort", () => {
  beforeEach(() => {
    invoke.mockReset();
    configService.save({ apiBaseUrl: "http://127.0.0.1:47300" });
  });

  it("apunta la app al puerto nuevo si el servidor de esta caja se movió", async () => {
    invoke.mockResolvedValue({ apiPort: 47301, pgPort: 47432, version: "1.0.0", apiPortMovedFrom: 47300, pgPortMovedFrom: null });
    expect(await followMasterPort()).toBe(true);
    expect(configService.load().apiBaseUrl).toBe("http://127.0.0.1:47301");
  });

  it("no cambia nada si el puerto es el mismo o no es caja principal", async () => {
    invoke.mockResolvedValue({ apiPort: 47300, pgPort: 47432, version: "1.0.0", apiPortMovedFrom: null, pgPortMovedFrom: null });
    expect(await followMasterPort()).toBe(false);
    invoke.mockResolvedValue(null);
    expect(await followMasterPort()).toBe(false);
    expect(configService.load().apiBaseUrl).toBe("http://127.0.0.1:47300");
  });
});
