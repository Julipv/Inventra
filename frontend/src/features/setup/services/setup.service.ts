import { setupStore } from "../stores/setup.store";
import type { SetupStep } from "../types";

export class SetupService {

	next(step: SetupStep) {

		setupStore.update((state) => ({
			...state,
			step
		}));
	}
}

export const setupService = new SetupService();