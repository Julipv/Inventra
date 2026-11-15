<script lang="ts">
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	type Variant = "primary" | "secondary" | "ghost" | "danger";

	let {
		variant = "secondary",
		iconOnly = false,
		type = "button",
		class: className = "",
		children,
		...rest
	}: HTMLButtonAttributes & { variant?: Variant; iconOnly?: boolean; children: Snippet } = $props();

	const VARIANTS: Record<Variant, string> = {
		primary: "bg-accent font-semibold text-accent-contrast hover:bg-[color-mix(in_srgb,var(--accent)_85%,var(--text))]",
		secondary: "border border-border bg-surface-2 text-fg hover:border-fg-muted",
		ghost: "text-fg-muted hover:bg-surface-2 hover:text-fg",
		danger: "bg-danger text-white hover:bg-[color-mix(in_srgb,var(--danger)_88%,var(--text))]",
	};
</script>

<button
	{type}
	class="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-base font-medium select-none transition-transform duration-100 ease-out active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 {iconOnly
		? ''
		: 'px-5'} {VARIANTS[variant]} {className}"
	{...rest}
>
	{@render children()}
</button>
