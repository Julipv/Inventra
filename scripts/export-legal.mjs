// Exporta los textos legales de la app a docs/legal/*.md para revisión jurídica.
import { mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
	resolve: (specifier, context, next) => {
		try {
			return next(specifier, context);
		} catch {
			return next(`${specifier}.ts`, context);
		}
	},
});

const legal = "../frontend/src/features/legal/";
const { DRAFT_NOTICE, LEGAL_VERSION } = await import(`${legal}legal.ts`);
const { LEGAL_DOCUMENTS } = await import(`${legal}documents.ts`);

const out = new URL("../docs/legal/", import.meta.url);
mkdirSync(out, { recursive: true });

for (const doc of LEGAL_DOCUMENTS) {
	const body = doc.sections.map((s) => [`## ${s.heading}`, ...s.paragraphs].join("\n\n"));
	const md = [`# ${doc.title}`, `> ${DRAFT_NOTICE}`, `Versión ${LEGAL_VERSION}`, ...body].join("\n\n");
	writeFileSync(new URL(`${doc.id}.md`, out), `${md}\n`);
}
