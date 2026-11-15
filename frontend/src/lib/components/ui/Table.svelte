<script lang="ts">
	import type { Snippet } from "svelte";
	import ListState from "./ListState.svelte";

	let {
		label,
		rows,
		empty,
		loading = false,
		error = null,
		onretry,
		head,
		children,
		footer,
	}: {
		label: string;
		rows: number;
		empty: string;
		loading?: boolean;
		error?: string | null;
		onretry?: () => void;
		head: Snippet;
		children: Snippet;
		footer?: Snippet;
	} = $props();
</script>

<!-- En una página en columna flexible la tabla se encoge hasta caber y desplaza su cuerpo bajo el encabezado fijo. -->
<div class="slab isolate min-h-0 overflow-x-hidden overflow-y-auto">
	<ListState {loading} {error} {onretry} empty={rows === 0} emptyText={empty}>
		<table class="data w-full border-collapse text-left" aria-label={label}>
			<thead><tr>{@render head()}</tr></thead>
			<tbody>{@render children()}</tbody>
		</table>
		{@render footer?.()}
	</ListState>
</div>

<style>
	.data :global(th) {
		position: sticky;
		top: 0;
		z-index: 1;
		background: color-mix(in srgb, var(--surface) 96%, transparent);
		box-shadow: inset 0 -1px var(--border);
		padding: 0.75rem 0.875rem;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--text-muted);
		white-space: nowrap;
	}

	.data :global(td) {
		padding: 0.75rem 0.875rem;
		vertical-align: middle;
		overflow-wrap: break-word;
		border-bottom: 1px solid var(--border);
	}

	.data :global(tbody tr:hover) {
		background: var(--surface-2);
	}
</style>
