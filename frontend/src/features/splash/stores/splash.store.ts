import { writable } from "svelte/store";

interface SplashState {
	label: string;
	progress: number;
	error: string | null;
}

const state = writable<SplashState>({ label: "", progress: 0, error: null });

export const splashStore = {
	subscribe: state.subscribe,

	step(label: string, progress: number) {
		state.set({ label, progress, error: null });
	},

	fail(error: string) {
		state.update((s) => ({ ...s, error }));
	},
};
