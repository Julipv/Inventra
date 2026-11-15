<script lang="ts">
	import type { Snippet } from "svelte";
	import Button from "./Button.svelte";

	let {
		loading = false,
		error = null,
		empty,
		emptyText,
		onretry,
		children,
	}: {
		loading?: boolean;
		error?: string | null;
		empty: boolean;
		emptyText: string;
		onretry?: () => void;
		children: Snippet;
	} = $props();
</script>

{#if loading}
	<p role="status" class="px-6 py-12 text-center text-fg-muted">Cargando…</p>
{:else if error}
	<div class="grid justify-items-center gap-3 px-6 py-12 text-center">
		<p role="alert" class="text-danger">{error}</p>
		{#if onretry}
			<Button onclick={onretry}>Reintentar</Button>
		{/if}
	</div>
{:else if empty}
	<p class="px-6 py-12 text-center text-fg-muted">{emptyText}</p>
{:else}
	{@render children()}
{/if}
