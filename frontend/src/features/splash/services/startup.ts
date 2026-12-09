import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { healthApi } from "$lib/api";
import { tokenStore } from "$lib/api/client";
import { homeFor } from "$lib/components/layout/nav";
import { configService } from "$lib/services/config";
import { masterState } from "$lib/services/provision";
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

/** Olvida la configuración de esta caja y abre el asistente inicial. Los datos de la Master no se tocan. */
export async function setUpAgain(): Promise<void> {
	configService.reset();
	tokenStore.clear();
	await goto(resolve("/setup"), { replaceState: true });
}

export async function startup(): Promise<void> {
	splashStore.step("Cargando configuración...", 20);
	// Se desinstaló conservando los datos: el asistente ofrece recuperar el acceso o empezar de cero.
	if (isTauri() && (await invoke<boolean>("take_reinstall_mark"))) return setUpAgain();
	const config = configService.load();
	if (!config.installed) {
		await goto(resolve("/setup"), { replaceState: true });
		return;
	}

	splashStore.step("Conectando con el servidor...", 50);
	if (!(await isServerReachable())) {
		// Configuración de una caja principal que ya no existe en esta PC (se desinstaló borrando los datos).
		if (config.nodeRole === "MASTER" && isTauri() && !(await masterState())) return setUpAgain();
		splashStore.fail(`No se puede conectar con la Master en ${config.apiBaseUrl}`);
		return;
	}

	splashStore.step("Comprobando sesión...", 80);
	await authStore.bootstrap();

	splashStore.step("Listo", 100);
	const { user } = authStore.current();
	await goto(resolve(user ? homeFor(user.role) : "/login"), { replaceState: true });
}
