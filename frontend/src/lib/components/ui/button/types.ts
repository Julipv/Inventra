export type ButtonVariant =
	| "primary"
	| "secondary"
	| "outline"
	| "ghost"
	| "danger";

export type ButtonSize =
	| "sm"
	| "md"
	| "lg";

export interface ButtonProps {
	variant?: ButtonVariant;
	size?: ButtonSize;

	loading?: boolean;
	disabled?: boolean;

	type?: "button" | "submit" | "reset";
	onclick?: MouseEventHandler<HTMLButtonElement>;
}
import type { MouseEventHandler } from "svelte/elements";
