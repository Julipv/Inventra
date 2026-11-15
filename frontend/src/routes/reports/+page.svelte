<script lang="ts">
	import { onMount } from "svelte";
	import { reportsApi, type LowStockItem, type SalesByDayPoint, type TaxSummary, type TopProduct } from "$lib/api/reports";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import Tabs from "$lib/components/ui/Tabs.svelte";
	import { formatCOP, formatDate, localDay, localDayRange, LOW_STOCK_THRESHOLD, TAX_RATE_LABEL, UNIT_LABEL } from "$lib/format";
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local scratch date, not reactive state
	const monthAgo = new Date();
	monthAgo.setDate(monthAgo.getDate() - 30);

	let tab = $state<"sales" | "tax" | "top" | "stock">("sales");
	let from = $state(localDay(monthAgo));
	let to = $state(localDay(new Date()));
	let sales = $state<SalesByDayPoint[]>([]);
	let tax = $state<TaxSummary | null>(null);
	let top = $state<TopProduct[]>([]);
	let lowStock = $state<LowStockItem[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	const totalSales = $derived(sales.reduce((sum, p) => sum + p.net, 0));
	const totalCount = $derived(sales.reduce((sum, p) => sum + p.count, 0));

	async function load() {
		loading = true;
		error = null;
		const range = localDayRange(from, to);
		try {
			[sales, tax, top, lowStock] = await Promise.all([
				reportsApi.salesByDay(range),
				reportsApi.taxSummary(range),
				reportsApi.topProducts({ ...range, limit: 10 }),
				reportsApi.lowStock(LOW_STOCK_THRESHOLD),
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar los reportes";
		} finally {
			loading = false;
		}
	}

	function apply(event: SubmitEvent) {
		event.preventDefault();
		load();
	}

	onMount(load);
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<Tabs
			label="Reportes"
			bind:value={tab}
			tabs={[
				{ id: "sales", label: "Ventas por dia" },
				{ id: "top", label: "Mas vendidos" },
				{ id: "stock", label: "Pocas existencias" },
			]}
		/>
		{#if tab !== "stock"}
			<form onsubmit={apply} class="flex flex-wrap items-end gap-3">
				<Field label="Desde">
					<input bind:value={from} type="date" required max={to} class="input" />
				</Field>
				<Field label="Hasta">
					<input bind:value={to} type="date" required min={from} class="input" />
				</Field>
				<Button type="submit">Aplicar</Button>
			</form>
		{/if}
	</div>

	{#if tab === "sales"}
		{#if !loading && !error}
			<dl class="grid rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-border">
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Total del periodo</dt>
					<dd class="text-2xl font-semibold tracking-tight tabular-nums">{formatCOP(totalSales)}</dd>
				</div>
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Numero de ventas</dt>
					<dd class="text-2xl font-semibold tabular-nums">{totalCount}</dd>
				</div>
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Venta promedio</dt>
					<dd class="text-2xl font-semibold tabular-nums">{formatCOP(totalCount > 0 ? totalSales / totalCount : 0)}</dd>
				</div>
			</dl>
		{/if}
		<Table label="Ventas por dia" rows={sales.length} {loading} {error} onretry={load} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Dia</th>
				<th class="text-right">Ventas</th>
				<th class="text-right">Total</th>
			{/snippet}
			{#each sales as point (point.day)}
				<tr>
					<td class="capitalize">{formatDate(`${point.day}T12:00:00`)}</td>
					<td class="text-right">{point.count}</td>
					<td class="text-right font-medium">{formatCOP(point.net)}</td>
				</tr>
			{/each}
		</Table>
	{:else if tab === "tax"}
		{#if tax && tax.historic.count > 0}
			<Notice tone="warning">
				{tax.historic.count} {tax.historic.count === 1 ? "venta" : "ventas"} ({formatCOP(tax.historic.total)}) anteriores al IVA no tienen desglose
			</Notice>
		{/if}
		<Table label="IVA por tarifa" rows={tax?.rows.length ?? 0} {loading} {error} onretry={load} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Tarifa</th>
				<th class="text-right">Base</th>
				<th class="text-right">IVA</th>
				<th class="text-right">Total</th>
			{/snippet}
			{#if tax}
				{#each tax.rows as row (row.rate)}
					<tr class="tabular-nums">
						<td class="font-medium">{TAX_RATE_LABEL[row.rate]}</td>
						<td class="text-right">{formatCOP(row.base)}</td>
						<td class="text-right">{formatCOP(row.tax)}</td>
						<td class="text-right">{formatCOP(row.total)}</td>
					</tr>
				{/each}
				<tr class="tabular-nums text-fg-muted">
					<td>Devoluciones</td>
					<td class="text-right">{formatCOP(-tax.returns.base)}</td>
					<td class="text-right">{formatCOP(-tax.returns.tax)}</td>
					<td class="text-right">{formatCOP(-tax.returns.total)}</td>
				</tr>
				<tr class="font-semibold tabular-nums">
					<td>Neto</td>
					<td class="text-right">{formatCOP(tax.net.base)}</td>
					<td class="text-right">{formatCOP(tax.net.tax)}</td>
					<td class="text-right">{formatCOP(tax.net.total)}</td>
				</tr>
			{/if}
		</Table>
	{:else if tab === "top"}
		<Table label="Productos mas vendidos" rows={top.length} {loading} {error} onretry={load} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Codigo</th>
				<th>Producto</th>
				<th class="text-right">Cantidad vendida</th>
				<th class="text-right">Ingresos</th>
			{/snippet}
			{#each top as product (product.productId)}
				<tr>
					<td class="text-sm text-fg-muted">{product.code}</td>
					<td class="font-medium">{product.name}</td>
					<td class="text-right whitespace-nowrap">{product.quantity} {UNIT_LABEL[product.unit]}</td>
					<td class="text-right font-medium">{formatCOP(product.revenue)}</td>
				</tr>
			{/each}
		</Table>
	{:else}
		<Table
			label="Productos con pocas existencias"
			rows={lowStock.length}
			{loading}
			{error}
			onretry={load}
			empty="Todos los productos tienen existencias suficientes"
		>
			{#snippet head()}
				<th>Codigo</th>
				<th>Producto</th>
				<th class="text-right">Existencias</th>
			{/snippet}
			{#each lowStock as item (item.id)}
				<tr>
					<td class="text-sm text-fg-muted">{item.code}</td>
					<td class="font-medium">{item.name}</td>
					<td class="text-right whitespace-nowrap {item.quantity <= 0 ? 'font-medium text-danger' : ''}">
						{item.quantity <= 0 ? "Sin stock" : `${item.quantity} ${UNIT_LABEL[item.unit]}`}
					</td>
				</tr>
			{/each}
		</Table>
	{/if}
</div>
