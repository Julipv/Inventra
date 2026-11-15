import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { healthApi } from "$lib/api";
import { homeFor } from "$lib/components/layout/nav";
import { configService } from "$lib/services/config";
import { authStore } from "$lib/stores/auth.store";
import { splashStore } from "../stores/splash.store";

const HEALTH_ATTEMPTS = 3;
const HEALTH_RETRY_DELAY_MS = 1000;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function isServerReachable(): Promise<boolean> {
	for (let attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++) {
		try {
			await healthApi.check();
			return true;
		} catch {
			if (attempt < HEALTH_ATTEMPTS) await sleep(HEALTH_RETRY_DELAY_MS);
		}
	}
	return false;
}

export async function startup(): Promise<void> {
	splashStore.step("Cargando configuracion...", 20);
	const config = configService.load();
	if (!config.installed) {
		await goto(resolve("/setup"), { replaceState: true });
		return;
	}

	splashStore.step("Conectando con el servidor...", 50);
	if (!(await isServerReachable())) {
		splashStore.fail(`No se puede conectar con la Master en ${config.apiBaseUrl}`);
		return;
	}

	splashStore.step("Comprobando sesion...", 80);
	await authStore.bootstrap();

	splashStore.step("Listo", 100);
	const { user } = authStore.current();
	await goto(resolve(user ? homeFor(user.role) : "/login"), { replaceState: true });
}
