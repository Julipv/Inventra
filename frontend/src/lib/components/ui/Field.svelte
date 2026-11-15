<script lang="ts">
	import type { Snippet } from "svelte";

	let { label, hint, class: className = "", children }: { label: string; hint?: string; class?: string; children: Snippet } =
		$props();
</script>

<label class="grid content-start gap-1.5 {className}">
	<span class="text-sm font-medium text-fg-muted">{label}</span>
	{@render children()}
	{#if hint}
		<span class="text-xs text-fg-muted">{hint}</span>
	{/if}
</label>
