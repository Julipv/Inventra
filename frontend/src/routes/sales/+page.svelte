<script lang="ts">
	import { onMount } from "svelte";
	import { salesApi, type Sale } from "$lib/api/sales";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatCOP, formatDateTime, PAYMENT_LABEL, STATUS_BADGE } from "$lib/format";

	const PAGE_SIZE = 50;

	let sales = $state<Sale[]>([]);
	let nextCursor = $state<string | null>(null);
	let loading = $state(true);
	let loadingMore = $state(false);
	let error = $state<string | null>(null);
	let moreError = $state<string | null>(null);
	let from = $state("");
	let to = $state("");

	// Los dias del filtro son locales: se envian como instantes para incluir el dia "hasta" completo.
	const range = () => ({
		from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
		to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
	});

	async function load() {
		loading = true;
		error = null;
		try {
			({ items: sales, nextCursor } = await salesApi.list({ limit: PAGE_SIZE, ...range() }));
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
			const page = await salesApi.list({ limit: PAGE_SIZE, cursor: nextCursor, ...range() });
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
			{@const status = STATUS_BADGE[sale.status]}
			<tr>
				<td class="whitespace-nowrap">{formatDateTime(sale.createdAt)}</td>
				<td class="text-sm text-fg-muted">#{sale.id.slice(0, 8)}</td>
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
