<script lang="ts">
	import type { Snippet } from "svelte";
	import { X } from "@lucide/svelte";
	import Button from "./Button.svelte";

	type Size = "sm" | "md" | "lg";

	let {
		open = $bindable(false),
		title,
		size = "md",
		onclose,
		children,
		footer,
	}: {
		open?: boolean;
		title: string;
		size?: Size;
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
	} = $props();

	const titleId = $props.id();
	const WIDTHS: Record<Size, string> = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-3xl" };

	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	function handleClose() {
		open = false;
		onclose?.();
	}
</script>

<!-- Sin cierre al pulsar fuera: un clic perdido en caja no debe descartar lo digitado. -->
<dialog
	bind:this={dialog}
	aria-labelledby={titleId}
	onclose={handleClose}
	class="modal m-auto w-[calc(100%-2rem)] {WIDTHS[size]} glass rounded-2xl border border-border p-0 text-fg shadow-float"
>
	<header class="flex items-center justify-between gap-4 border-b border-border py-2 pr-2 pl-6">
		<h2 id={titleId} class="text-lg font-semibold">{title}</h2>
		<Button variant="ghost" iconOnly aria-label="Cerrar" onclick={() => (open = false)}>
			<X size={20} aria-hidden="true" />
		</Button>
	</header>
	<div class="max-h-[70dvh] overflow-y-auto px-6 py-5">
		{@render children()}
	</div>
	{#if footer}
		<footer class="flex justify-end gap-3 border-t border-border px-6 py-4">
			{@render footer()}
		</footer>
	{/if}
</dialog>

<style>
	.modal::backdrop {
		background: rgb(5 8 12 / 0.55);
		backdrop-filter: blur(4px);
	}

	.modal[open] {
		opacity: 1;
		transform: none;
		transition:
			opacity 150ms ease-out,
			transform 150ms ease-out;

		@starting-style {
			opacity: 0;
			transform: translateY(6px) scale(0.99);
		}
	}
</style>
