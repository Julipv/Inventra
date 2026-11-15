import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS } from "./documents";
import { CREDIT } from "./legal";

describe("textos legales", () => {
	it("firma la autoría con el texto exacto", () => {
		expect(CREDIT).toBe("Desarrollado por Julipv");
	});

	it("la licencia prohíbe comercializar el software", () => {
		const license = LEGAL_DOCUMENTS.find((d) => d.id === "licencia");
		expect(license?.sections.flatMap((s) => s.paragraphs).join(" ")).toContain(
			"Queda prohibida su comercialización, reventa, redistribución o sublicenciamiento por parte del licenciatario",
		);
	});
});
