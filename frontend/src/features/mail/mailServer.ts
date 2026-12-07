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

/** Servidor SMTP según el dominio del correo; null si hay que escribirlo a mano. */
export const detectServer = (email: string): MailServer | null =>
	BY_DOMAIN[email.trim().toLowerCase().split("@")[1] ?? ""] ?? null;
