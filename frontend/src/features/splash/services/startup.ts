import { splashStore } from "../stores/splash.store";

const sleep = (ms: number) =>
	new Promise((resolve) => setTimeout(resolve, ms));

export async function startup() {
	let state: any;

	const unsubscribe = splashStore.subscribe((v) => {
		state = v;
	});

	for (let i = 0; i < state.steps.length; i++) {
		await sleep(700);

		splashStore.update((s) => ({
			...s,
			currentStep: i,
			progress: s.steps[i].progress
		}));
	}

	await sleep(300);

	splashStore.update((s) => ({
		...s,
		finished: true
	}));

	unsubscribe();
}