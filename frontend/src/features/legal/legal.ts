export const LEGAL_VERSION = "2026-11-15";

export const PROVIDER = {
	name: "Julipv",
	profile: "https://github.com/Julipv",
	country: "Colombia",
	contact: "https://github.com/Julipv/Inventra/issues",
} as const;

export const CREDIT = `Desarrollado por ${PROVIDER.name}`;

export type LegalDocumentId = "terminos" | "licencia" | "privacidad";

export interface LegalSection {
	heading: string;
	paragraphs: string[];
}

export interface LegalDocument {
	id: LegalDocumentId;
	label: string;
	title: string;
	sections: LegalSection[];
}

export const PROVIDER_SECTION: LegalSection = {
	heading: "Identificación de la proveedora",
	paragraphs: [
		`Inventra es un software creado por ${PROVIDER.name} (${PROVIDER.profile}), persona natural residente en ${PROVIDER.country} (en adelante, «la Autora» o «la Proveedora»), quien es la titular de todos los derechos sobre el software.`,
		`Contacto: issues del repositorio ${PROVIDER.contact} (etiqueta «licencia comercial»).`,
	],
};
