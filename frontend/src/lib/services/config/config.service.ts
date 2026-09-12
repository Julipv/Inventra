import type { AppConfig } from "./types";

const DEFAULT_CONFIG: AppConfig = {
	installed: false,
	version: "1.0.0"
};

class ConfigService {

	private config: AppConfig = DEFAULT_CONFIG;

	async load(): Promise<AppConfig> {

		// Más adelante leerá el archivo desde Tauri.

		return this.config;
	}

	async save(config: AppConfig): Promise<void> {

		// Más adelante guardará el archivo.

		this.config = config;
	}

	async reset(): Promise<void> {

		this.config = DEFAULT_CONFIG;
	}

}

export const configService = new ConfigService();