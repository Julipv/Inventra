import type { AppConfig } from "./types";

const STORAGE_KEY = "inventra.config";

const defaults = (): AppConfig => ({
	installed: false,
	nodeRole: null,
	apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:3000",
	nodeId: null,
	nodeToken: null,
	masterId: null,
	nodeName: null,
	version: "1.0.0",
});

export const normalizeApiUrl = (url: string): string => url.trim().replace(/\/+$/, "");

export const configService = {
	load(): AppConfig {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			return raw ? { ...defaults(), ...JSON.parse(raw) } : defaults();
		} catch {
			return defaults();
		}
	},

	save(patch: Partial<AppConfig>): AppConfig {
		const config = { ...this.load(), ...patch };
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
		} catch (error) {
			console.error("No se pudo guardar la configuración", error);
		}
		return config;
	},

	reset(): void {
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch (error) {
			console.error("No se pudo borrar la configuración", error);
		}
	},
};
