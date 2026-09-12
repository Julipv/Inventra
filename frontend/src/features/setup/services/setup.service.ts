import { get } from "svelte/store";
import { setupStore } from "../stores/setup.store";
import type { SetupStep } from "../types";

export class SetupService {

	next(step: SetupStep) {

		setupStore.update((state) => ({
			...state,
			step
		}));
	}

	getState() {

		return get(setupStore);
	}
}

export const setupService = new SetupService();