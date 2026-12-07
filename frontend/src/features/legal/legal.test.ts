import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS } from "./documents";
import { CREDIT } from "./legal";

describe("textos legales", () => {
	it("firma la autoría con el texto exacto", () => {
		expect(CREDIT).toBe("Desarrollado por Julipv");
	});

	it("la licencia es la AGPL-3.0 y gratuita", () => {
		const license = LEGAL_DOCUMENTS.find((d) => d.id === "licencia");
		expect(license?.sections.flatMap((s) => s.paragraphs).join(" ")).toContain(
			"GNU AGPL-3.0",
		);
	});
});
