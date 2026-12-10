<script lang="ts">
	import type { Snippet } from "svelte";
	import HelpLink from "./HelpLink.svelte";

	// guide: guía paso a paso en la web (lib/help.ts).
	let { title, guide, children }: { title: string; guide?: string; children: Snippet } = $props();

	const id = $props.id();
</script>

<!-- Popover nativo: Esc y clic fuera lo cierran sin JS; WebView2 (Chromium) soporta anclaje CSS. -->
<button
	type="button"
	popovertarget={id}
	aria-label="Ayuda: {title}"
	class="help-trigger inline-grid size-6 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-xs leading-none font-semibold text-fg-muted transition-colors hover:border-fg-muted hover:text-fg"
	style:anchor-name="--{id}"
>?</button>
<div
	{id}
	popover
	role={guide ? "dialog" : "tooltip"}
	aria-label={guide ? `Ayuda: ${title}` : undefined}
	class="help-pop glass m-0 w-72 rounded-xl border border-border p-3.5 text-left text-sm font-normal text-fg shadow-float"
	style:position-anchor="--{id}"
>
	<p class="mb-1 font-semibold">{title}</p>
	<div class="text-fg-muted">{@render children()}</div>
	{#if guide}<HelpLink href={guide} class="mt-2 block" />{/if}
</div>

<style>
	.help-pop {
		position-area: bottom span-right;
		position-try-fallbacks: flip-block, flip-inline;
		margin-top: 0.375rem;
	}
</style>
