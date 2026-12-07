import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
	it("uses semicolons and decimal commas for Excel in Spanish", () => {
		expect(toCsv(["Producto", "Total"], [["Arroz", 1234.5]])).toBe("Producto;Total\r\nArroz;1234,5");
	});

	it("quotes text with separators or quotes", () => {
		expect(toCsv(["A"], [['Dice "hola"; adiós']])).toBe('A\r\n"Dice ""hola""; adiós"');
	});
});
