import { describe, expect, it } from "vitest";
import { cashDifference, differenceLabel, differenceTone } from "./cash";

describe("cashDifference", () => {
  it("is counted minus expected, rounded to cents", () => {
    expect(cashDifference(150000, 150000)).toBe(0);
    expect(cashDifference(149000, 150000)).toBe(-1000);
    expect(cashDifference(0.3, 0.1)).toBe(0.2);
  });
});

describe("differenceLabel", () => {
  it("names a match, a surplus and a shortfall", () => {
    expect(differenceLabel(0)).toBe("Cuadra");
    expect(differenceLabel(2000)).toMatch(/^Sobran \$\s?2\.000$/);
    expect(differenceLabel(-1500)).toMatch(/^Faltan \$\s?1\.500$/);
  });

  it("flags any non-zero difference", () => {
    expect(differenceTone(0)).toBe("success");
    expect(differenceTone(-1)).toBe("warning");
  });
});
