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

<section aria-labelledby={titleId} class="rounded-2xl border border-border bg-surface p-6">
	<header class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 id={titleId} class="text-lg font-semibold">{title}</h2>
			{#if description}
				<p class="text-sm text-fg-muted">{description}</p>
			{/if}
		</div>
		{@render actions?.()}
	</header>
	<div class="pt-5">
		{@render children()}
	</div>
</section>
