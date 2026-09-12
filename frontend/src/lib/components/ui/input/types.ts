import type { FullAutoFill, HTMLInputTypeAttribute } from "svelte/elements";

export interface InputProps {

	value?: string;

	label?: string;

	placeholder?: string;

	type?: HTMLInputTypeAttribute;

	disabled?: boolean;

	required?: boolean;

	error?: string;

	hint?: string;

	name?: string;

	id?: string;

	autocomplete?: FullAutoFill;

}
