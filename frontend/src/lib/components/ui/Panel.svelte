<script lang="ts">
	import type { Snippet } from "svelte";

	let {
		title,
		description,
		actions,
		children,
	}: { title: string; description?: string; actions?: Snippet; children: Snippet } = $props();

	const titleId = $props.id();
</script>

<section aria-labelledby={titleId} class="rounded-xl border border-border bg-surface">
	<header class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
		<div>
			<h2 id={titleId} class="text-lg font-semibold">{title}</h2>
			{#if description}
				<p class="text-sm text-fg-muted">{description}</p>
			{/if}
		</div>
		{@render actions?.()}
	</header>
	<div class="p-5">
		{@render children()}
	</div>
</section>
