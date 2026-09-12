import { writable } from "svelte/store";
import type { SetupState } from "../types";

const initialState: SetupState = {
	step: "WELCOME",

	data: {}
};

export const setupStore = writable(initialState);