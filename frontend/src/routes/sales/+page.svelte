<script lang="ts">
	import { onMount } from "svelte";
	import { ChevronRight } from "@lucide/svelte";
	import { salesApi, type Sale } from "$lib/api/sales";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatCOP, formatDateTime, localDayRange, PAYMENT_LABEL, STATUS_BADGE } from "$lib/format";
	import SaleDetail from "$features/sales/SaleDetail.svelte";
	import { saleStatus } from "$features/sales/sales";

	const PAGE_SIZE = 50;

	let sales = $state<Sale[]>([]);
	let nextCursor = $state<string | null>(null);
	let loading = $state(true);
	let loadingMore = $state(false);
	let error = $state<string | null>(null);
	let moreError = $state<string | null>(null);
	let from = $state("");
	let to = $state("");
	let selectedId = $state<string | null>(null);
	// "Cargar mas" sigue el rango ya aplicado, no lo que este escrito en los filtros.
	let applied = localDayRange("", "");

	async function load() {
		loading = true;
		error = null;
		applied = localDayRange(from, to);
		try {
			({ items: sales, nextCursor } = await salesApi.list({ limit: PAGE_SIZE, ...applied }));
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar las ventas";
		} finally {
			loading = false;
		}
	}

	async function loadMore() {
		if (!nextCursor) return;
		loadingMore = true;
		moreError = null;
		try {
			const page = await salesApi.list({ limit: PAGE_SIZE, cursor: nextCursor, ...applied });
			sales = [...sales, ...page.items];
			nextCursor = page.nextCursor;
		} catch (err) {
			moreError = err instanceof Error ? err.message : "No se pudieron cargar mas ventas";
		} finally {
			loadingMore = false;
		}
	}

	function applyFilter(event: SubmitEvent) {
		event.preventDefault();
		load();
	}

	function clearFilter() {
		from = to = "";
		load();
	}

	const replaceRow = (updated: Sale) => (sales = sales.map((sale) => (sale.id === updated.id ? updated : sale)));

	onMount(load);
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<form onsubmit={applyFilter} class="flex flex-wrap items-end gap-3">
		<Field label="Desde">
			<input bind:value={from} type="date" max={to || undefined} class="input" />
		</Field>
		<Field label="Hasta">
			<input bind:value={to} type="date" min={from || undefined} class="input" />
		</Field>
		<Button type="submit">Filtrar</Button>
		{#if from || to}
			<Button variant="ghost" onclick={clearFilter}>Quitar filtro</Button>
		{/if}
	</form>

	<Table
		label="Ventas"
		rows={sales.length}
		{loading}
		{error}
		onretry={load}
		empty={from || to ? "No hay ventas en ese rango de fechas" : "Aun no hay ventas registradas"}
	>
		{#snippet head()}
			<th>Fecha</th>
			<th>Venta</th>
			<th>Cajero</th>
			<th>Cliente</th>
			<th>Pago</th>
			<th>Estado</th>
			<th class="text-right">Productos</th>
			<th class="text-right">Total</th>
		{/snippet}
		{#each sales as sale (sale.id)}
			{@const status = STATUS_BADGE[saleStatus(sale)]}
			<tr>
				<td>{formatDateTime(sale.createdAt)}</td>
				<td class="py-1.5">
					<Button variant="ghost" iconOnly class="-ml-2 px-2" aria-label="Ver detalle de la venta #{sale.id.slice(0, 8)}" onclick={() => (selectedId = sale.id)}>
						#{sale.id.slice(0, 8)}
						<ChevronRight size={16} aria-hidden="true" />
					</Button>
				</td>
				<td>{sale.createdBy?.name ?? "—"}</td>
				<td>{sale.customer?.name ?? "Mostrador"}</td>
				<td>{PAYMENT_LABEL[sale.paymentMethod]}</td>
				<td><Badge tone={status.tone}>{status.label}</Badge></td>
				<td class="text-right">{sale.items?.length ?? "—"}</td>
				<td class="text-right font-semibold whitespace-nowrap">{formatCOP(sale.total)}</td>
			</tr>
		{/each}
		{#snippet footer()}
			{#if nextCursor || moreError}
				<div class="grid justify-items-center gap-3 border-t border-border p-4">
					{#if moreError}
						<Notice>{moreError}</Notice>
					{/if}
					<Button disabled={loadingMore} onclick={loadMore}>{loadingMore ? "Cargando…" : "Cargar mas"}</Button>
				</div>
			{/if}
		{/snippet}
	</Table>
</div>

{#if selectedId}
	<SaleDetail id={selectedId} onchange={replaceRow} onclose={() => (selectedId = null)} />
{/if}
