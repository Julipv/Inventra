import type { MailSecurity } from "$lib/api/mail";

export interface MailServer {
	label: string;
	host: string;
	port: number;
	security: MailSecurity;
}

const GMAIL: MailServer = { label: "Gmail", host: "smtp.gmail.com", port: 465, security: "TLS" };
const OUTLOOK: MailServer = { label: "Outlook", host: "smtp-mail.outlook.com", port: 587, security: "STARTTLS" };
const YAHOO: MailServer = { label: "Yahoo", host: "smtp.mail.yahoo.com", port: 465, security: "TLS" };

const BY_DOMAIN: Record<string, MailServer> = {
	"gmail.com": GMAIL,
	"googlemail.com": GMAIL,
	"outlook.com": OUTLOOK,
	"outlook.es": OUTLOOK,
	"hotmail.com": OUTLOOK,
	"hotmail.es": OUTLOOK,
	"live.com": OUTLOOK,
	"msn.com": OUTLOOK,
	"yahoo.com": YAHOO,
	"yahoo.es": YAHOO,
};

export type GuideStep = { text: string; link?: string };
export interface PasswordGuide {
	/** Aviso cuando el proveedor ya no deja enviar con contraseña de aplicación. */
	warning?: string;
	steps: GuideStep[];
}

/** Paso a paso para conseguir la contraseña de aplicación, por proveedor (revisado en diciembre de 2026). */
export const PASSWORD_GUIDES: Record<"Gmail" | "Outlook" | "Yahoo" | "Otro", PasswordGuide> = {
	Gmail: {
		steps: [
			{ text: "Activa la verificación en dos pasos de tu cuenta de Google (si ya la tienes, sigue al paso 2).", link: "https://myaccount.google.com/signinoptions/twosv" },
			{ text: "Abre la página de contraseñas de aplicación de Google e inicia sesión con el correo del negocio.", link: "https://myaccount.google.com/apppasswords" },
			{ text: "Escribe un nombre para reconocerla, por ejemplo «Ivystock», y pulsa «Crear»." },
			{ text: "Google te muestra una clave de 16 letras. Cópiala y pégala aquí en «Contraseña de aplicación» (con o sin espacios, da igual)." },
			{ text: "Pulsa «Guardar» y luego «Enviar correo de prueba» para comprobar que funciona." },
		],
	},
	Outlook: {
		warning:
			"Microsoft ya no deja que programas como Ivystock envíen correos desde cuentas personales de Outlook o Hotmail con contraseña. Te recomendamos crear un correo de Gmail para el negocio y usarlo aquí.",
		steps: [{ text: "Crea una cuenta de Gmail gratis para el negocio y sigue los pasos de Gmail.", link: "https://accounts.google.com/signup" }],
	},
	Yahoo: {
		steps: [
			{ text: "Abre la página de contraseñas de aplicación de Yahoo e inicia sesión con el correo del negocio.", link: "https://login.yahoo.com/account/security/app-passwords" },
			{ text: "Pulsa «Generar contraseña de aplicación» (o «Comenzar»)." },
			{ text: "Escribe un nombre para reconocerla, por ejemplo «Ivystock», y pulsa «Generar contraseña»." },
			{ text: "Copia la clave que te muestra (solo se ve una vez) y pégala aquí en «Contraseña de aplicación»." },
			{ text: "Pulsa «Guardar» y luego «Enviar correo de prueba» para comprobar que funciona." },
		],
	},
	Otro: {
		steps: [
			{ text: "Pregúntale a quien te da el correo (tu proveedor de dominio o de correo) por los datos SMTP: servidor, puerto y seguridad." },
			{ text: "Si tu proveedor usa contraseñas de aplicación, crea una con el nombre «Ivystock». Si no, usa la contraseña del correo." },
			{ text: "Escríbela aquí, llena «Opciones avanzadas» con los datos del servidor y pulsa «Guardar»." },
			{ text: "Pulsa «Enviar correo de prueba» para comprobar que funciona." },
		],
	},
};

/** Servidor SMTP según el dominio del correo; null si hay que escribirlo a mano. */
export const detectServer = (email: string): MailServer | null =>
	BY_DOMAIN[email.trim().toLowerCase().split("@")[1] ?? ""] ?? null;
