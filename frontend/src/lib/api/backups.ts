import { api, unwrap } from "./client";

export type BackupKind = "manual" | "auto" | "update" | "restore";

export interface AutoBackupSettings {
	every: "off" | "week" | "fortnight" | "month";
	keep: number;
}

export interface Backup {
	name: string;
	size: number;
	createdAt: string;
	kind: BackupKind;
}

// Respaldar o restaurar una base grande puede tardar varios minutos.
const LONG = { timeout: 15 * 60 * 1000 };

export interface BackupStatus {
	every: AutoBackupSettings["every"];
	lastAt: string | null;
}

export const backupsApi = {
	status: async (): Promise<BackupStatus> => unwrap<BackupStatus>(await api.get("/backups/status")),
	list: async (): Promise<Backup[]> => unwrap<Backup[]>(await api.get("/backups")),
	settings: async (): Promise<AutoBackupSettings> =>
		unwrap<AutoBackupSettings>(await api.get("/backups/settings")),
	saveSettings: async (settings: AutoBackupSettings): Promise<AutoBackupSettings> =>
		unwrap<AutoBackupSettings>(await api.put("/backups/settings", settings)),
	create: async (): Promise<Backup> => unwrap<Backup>(await api.post("/backups", undefined, LONG)),
	restore: async (name: string): Promise<{ restored: Backup; safety: Backup }> =>
		unwrap<{ restored: Backup; safety: Backup }>(
			await api.post(`/backups/${encodeURIComponent(name)}/restore`, undefined, LONG),
		),
};
