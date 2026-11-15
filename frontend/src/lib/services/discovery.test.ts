import { describe, expect, it } from "vitest";
import { expectedProof } from "./discovery";

// Valor calculado con la misma fórmula que usa la Master (network.service proveIdentity).
const MASTER_PROOF = "5ef6c6cd3ce8fc1db9c215d2c17aae0ad4ab0a99b31df52f5b34bac9bfeec943";

describe("expectedProof", () => {
  it("coincide con la prueba que firma la Master", async () => {
    expect(await expectedProof("nsk_secreto", "a1b2c3d4e5f60718")).toBe(MASTER_PROOF);
  });

  it("cambia si el token es otro", async () => {
    expect(await expectedProof("otro", "a1b2c3d4e5f60718")).not.toBe(MASTER_PROOF);
  });
});
