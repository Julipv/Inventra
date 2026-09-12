import { writable } from "svelte/store";
import type { SplashState } from "../types";

const initialState: SplashState = {
	currentStep: 0,
	progress: 0,
	finished: false,

	steps: [
		{
			id: "config",
			label: "Cargando configuración...",
			progress: 15
		},
		{
			id: "database",
			label: "Inicializando base de datos...",
			progress: 35
		},
		{
			id: "network",
			label: "Verificando conexión...",
			progress: 55
		},
		{
			id: "session",
			label: "Comprobando sesión...",
			progress: 80
		},
		{
			id: "ready",
			label: "Preparando Inventra...",
			progress: 100
		}
	]
};

export const splashStore = writable(initialState);