<script lang="ts">
	import { ScanBarcode, Search } from "@lucide/svelte";
	import type { Product } from "$lib/api/products";
	import { formatCOP, UNIT_LABEL } from "$lib/format";
	import { findByCode, stockOf } from "./cart";

	let {
		products,
		loading,
		error,
		onadd,
		offline = false,
	}: {
		products: Product[];
		loading: boolean;
		error: string | null;
		onadd: (product: Product) => boolean;
		/** Sin conexión el stock es aproximado: los productos en 0 se pueden elegir (se pide confirmación). */
		offline?: boolean;
	} = $props();

	let search = $state("");
	let notice = $state<string | null>(null);
	let input: HTMLInputElement;

	const filtered = $derived.by(() => {
		const term = search.trim().toLowerCase();
		const active = products.filter((p) => p.isActive);
		return term ? active.filter((p) => p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)) : active;
	});

	export function focus() {
		input.focus();
		input.select();
	}

	function add(product: Product) {
		notice = onadd(product) || offline ? null : `Sin más existencias de ${product.name}`;
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== "Enter" || !search.trim()) return;
		event.preventDefault();
		const match = findByCode(products, search);
		if (match && match.isActive && (offline || stockOf(match) > 0)) {
			add(match);
			search = "";
		} else if (match || filtered.length === 0) {
			// Escaneo fallido: limpiar para que el siguiente código no se concatene.
			notice = `No hay un producto disponible con el código ${search.trim()}`;
			search = "";
		}
	}
</script>

<section aria-labelledby="catalog-title" class="flex min-h-0 flex-col gap-4">
	<h2 id="catalog-title" class="sr-only">Catálogo</h2>
	<div>
		<label for="pos-search" class="mb-1.5 flex items-center justify-between text-sm text-fg-muted">
			<span>Buscar o escanear</span>
			<kbd class="rounded border border-border px-1.5 text-xs">F2</kbd>
		</label>
		<div class="relative">
			<Search size={20} class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
			<input
				bind:this={input}
				bind:value={search}
				{onkeydown}
				oninput={() => (notice = null)}
				id="pos-search"
				type="search"
				autocomplete="off"
				spellcheck="false"
				aria-describedby="pos-search-status"
				class="min-h-12 w-full rounded-lg border border-border bg-surface pr-4 pl-11 text-lg text-fg transition-colors duration-100 focus:border-accent"
			/>
		</div>
		<p id="pos-search-status" role="status" class="mt-1.5 min-h-5 text-sm text-danger">
			{notice ?? ""}
		</p>
	</div>

	{#if loading}
		<p class="text-fg-muted">Cargando productos…</p>
	{:else if error}
		<p role="alert" class="text-danger">{error}</p>
	{:else if filtered.length === 0}
		<p class="flex items-center gap-2 text-fg-muted">
			<ScanBarcode size={20} aria-hidden="true" />
			{search ? `Ningún producto coincide con "${search}"` : "No hay productos activos"}
		</p>
	{:else}
		<ul class="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] content-start gap-2 overflow-y-auto pr-1">
			{#each filtered as product (product.id)}
				{@const stock = stockOf(product)}
				<li>
					<button
						type="button"
						disabled={stock <= 0 && !offline}
						onclick={() => add(product)}
						class="flex h-full w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-surface p-3 text-left transition-colors duration-100 hover:border-accent hover:bg-surface-2 active:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border disabled:hover:bg-surface"
					>
						<span class="line-clamp-2 text-base leading-snug font-medium text-fg">{product.name}</span>
						<span class="text-xs text-fg-muted tabular-nums">{product.code}</span>
						<span class="mt-auto flex items-baseline justify-between gap-2 pt-2 tabular-nums">
							<span class="text-lg font-semibold text-fg">{formatCOP(product.price)}</span>
							<span class="text-xs {stock > 0 ? 'text-fg-muted' : 'font-medium text-danger'}">
								{stock > 0 ? `${stock} ${UNIT_LABEL[product.unit]}` : "Sin stock"}
							</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>
