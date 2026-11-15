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

<section aria-labelledby={titleId}>
	<header class="flex flex-wrap items-end justify-between gap-3 border-b-2 border-fg pb-2">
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
