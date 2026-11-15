export const LEGAL_VERSION = "2026-11-15";

export const DRAFT_NOTICE = "Borrador — revisar con un abogado antes de su uso comercial";

export const PROVIDER = {
	name: "Julipv",
	idDocument: "cédula de ciudadanía ***REMOVED***",
	city: "Medellín (Antioquia), Colombia",
	email: "github.com/Julipv",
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
		`Inventra es un software creado por ${PROVIDER.name}, persona natural identificada con ${PROVIDER.idDocument}, domiciliada en ${PROVIDER.city} (en adelante, «la Autora» o «la Proveedora»), quien es la titular de todos los derechos sobre el software.`,
		`Correo electrónico de contacto: ${PROVIDER.email}.`,
	],
};
