import { api, unwrap } from "./client";

export type MailSecurity = "TLS" | "STARTTLS";

export interface MailSettings {
  enabled: boolean;
  host: string;
  port: number;
  security: MailSecurity;
  username: string;
  fromAddress: string;
  fromName: string | null;
  /** La contraseña nunca llega al navegador: solo si hay una guardada. */
  hasPassword: boolean;
}

/** Vacía: se conserva la contraseña guardada. */
export type MailSettingsInput = Omit<MailSettings, "hasPassword" | "fromAddress" | "fromName"> & { password?: string };

// Enviar por SMTP puede tardar más que una petición normal.
const SEND_TIMEOUT = 60000;

export const mailApi = {
  status: async (): Promise<{ enabled: boolean }> => unwrap(await api.get("/mail/status")),
  settings: async (): Promise<MailSettings | null> => unwrap(await api.get("/mail/settings")),
  save: async (input: MailSettingsInput): Promise<MailSettings> => unwrap(await api.put("/mail/settings", input)),
  /** Sin destinatario, la prueba va al mismo correo del negocio. */
  test: async (to?: string): Promise<{ to: string }> =>
    unwrap(await api.post("/mail/test", { to: to || undefined }, { timeout: SEND_TIMEOUT })),
  sendReceipt: async (input: {
    saleId: string;
    to: string;
    pdfBase64: string;
    saveToCustomer?: boolean;
  }): Promise<{ to: string; savedToCustomer: boolean }> =>
    unwrap(await api.post("/mail/receipt", input, { timeout: SEND_TIMEOUT })),
};
