import { describe, expect, it } from "vitest";
import { HELP } from "./help";

// La web vive en otro repositorio (Ivystock_website), al lado de este en el escritorio. Si no está, se omite.
type Guides = { GUIDES: { slug: string; sections: { id: string }[] }[] };
const web = Object.values(import.meta.glob<Guides>("../../../../Ivystock_website/tools/ayuda-contenido.mjs"))[0];

describe("HELP", () => {
	it("son direcciones https de la ayuda", () => {
		for (const url of Object.values(HELP)) expect(url).toMatch(/^https:\/\/ivystock\.julianaparra\.me\/ayuda\//);
	});

	it.skipIf(!web)("cada enlace lleva a una guía y sección que existen en la web", async () => {
		const { GUIDES } = await web!();
		for (const url of Object.values(HELP)) {
			const [, slug, id] = url.match(/\/ayuda\/([^/]*)\/?(?:#(.+))?$/) ?? [];
			if (!slug) continue; // el índice
			const guide = GUIDES.find((g) => g.slug === slug);
			expect(guide, url).toBeDefined();
			if (id) expect(guide!.sections.map((s) => s.id), url).toContain(id);
		}
	});
});
