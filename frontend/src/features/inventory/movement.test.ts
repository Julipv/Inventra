import { describe, expect, it } from "vitest";
import { previewStock } from "./movement";

describe("previewStock", () => {
  it("subtracts an outgoing quantity", () => expect(previewStock(12, 3, "out")).toEqual({ after: 9, change: -3, valid: true }));
  it("blocks leaving stock negative", () => expect(previewStock(2, 5, "out").valid).toBe(false));
  it("adds an incoming quantity", () => expect(previewStock(0, 5, "in")).toEqual({ after: 5, change: 5, valid: true }));
  it("correction computes the difference", () => expect(previewStock(12, 15, "set")).toEqual({ after: 15, change: 3, valid: true }));
  it("correction to the same quantity does nothing", () => expect(previewStock(12, 12, "set")).toEqual({ after: 12, change: 0, valid: false }));
  it("empty quantity is not valid", () => expect(previewStock(12, null, "in").valid).toBe(false));
});

import { reasonsFor } from "./movement";

describe("reasonsFor", () => {
  it("billetera cannot subtract", () => expect(reasonsFor("out", "BILLETERA")).toEqual([]));
  it("billetera only receives merchandise", () => expect(reasonsFor("in", "BILLETERA").map((r) => r.type)).toEqual(["PURCHASE"]));
  it("worker has no customer returns", () => expect(reasonsFor("in", "WORKER").map((r) => r.type)).toEqual(["PURCHASE", "ADJUSTMENT_IN"]));
});

import { appliesNow } from "./movement";

describe("appliesNow", () => {
  const base = { autoApplies: false, firstLoad: false };
  it("purchases always apply", () => expect(appliesNow({ ...base, type: "PURCHASE" })).toBe(true));
  it("adjustments wait for approval", () => expect(appliesNow({ ...base, type: "ADJUSTMENT_IN" })).toBe(false));
  it("first load of an incoming adjustment applies", () => expect(appliesNow({ ...base, firstLoad: true, type: "ADJUSTMENT_IN" })).toBe(true));
  it("first load does not cover outgoing movements", () => expect(appliesNow({ ...base, firstLoad: true, type: "LOSS" })).toBe(false));
  it("admin or approvals off apply", () => expect(appliesNow({ ...base, autoApplies: true, type: "LOSS" })).toBe(true));
});
