<script lang="ts">
	import { onMount } from "svelte";
	import { companiesApi } from "$lib/api";
	import { reportsApi, type LowStockItem, type SalesByDayPoint, type TaxSummary, type TopProduct } from "$lib/api/reports";
	import { FileSpreadsheet } from "@lucide/svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import { downloadCsv } from "$lib/csv";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import Tabs from "$lib/components/ui/Tabs.svelte";
	import { formatCOP, formatDate, localDay, localDayRange, LOW_STOCK_THRESHOLD, TAX_RATE_LABEL, UNIT_LABEL, errorMessage } from "$lib/format";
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
	let taxLoading = $state(true);
	let taxError = $state<string | null>(null);
	let ivaResponsible = $state(true);

	const totalSales = $derived(sales.reduce((sum, p) => sum + p.net, 0));
	const negated = (value: number) => formatCOP(value === 0 ? 0 : -value);
	const totalCount = $derived(sales.reduce((sum, p) => sum + p.count, 0));
	const hasProfit = $derived(top.some((p) => p.profit != null));

	// Descarga lo que se ve en la pestaña actual, con el periodo en el nombre del archivo.
	function exportTab() {
		const period = `${from}_a_${to}`;
		if (tab === "sales") {
			downloadCsv(
				`ventas-por-dia_${period}`,
				["Día", "Ventas", "Bruto", "Devoluciones", "Neto"],
				sales.map((p) => [p.day, p.count, p.gross, p.returns, p.net]),
			);
		} else if (tab === "tax" && tax) {
			downloadCsv(`iva_${period}`, ["Tarifa", "Base", "IVA", "Total"], [
				...tax.rows.map((r) => [TAX_RATE_LABEL[r.rate], r.base, r.tax, r.total]),
				["Devoluciones", -tax.returns.base, -tax.returns.tax, -tax.returns.total],
				["Neto", tax.net.base, tax.net.tax, tax.net.total],
			]);
		} else if (tab === "top") {
			downloadCsv(
				`mas-vendidos_${period}`,
				["Código", "Producto", "Cantidad", "Unidad", "Ingresos", "Ganancia"],
				top.map((p) => [p.code, p.name, p.quantity, UNIT_LABEL[p.unit], p.revenue, p.profit ?? ""]),
			);
		} else if (tab === "stock") {
			downloadCsv(
				`pocas-existencias_${localDay(new Date())}`,
				["Código", "Producto", "Existencias", "Unidad", "Mínimo"],
				lowStock.map((i) => [i.code, i.name, i.quantity, UNIT_LABEL[i.unit], i.minStock ?? LOW_STOCK_THRESHOLD]),
			);
		}
	}

	async function load() {
		loading = true;
		error = null;
		const range = localDayRange(from, to);
		try {
			[sales, top, lowStock] = await Promise.all([
				reportsApi.salesByDay(range),
				reportsApi.topProducts({ ...range, limit: 10 }),
				reportsApi.lowStock(LOW_STOCK_THRESHOLD),
			]);
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar los reportes");
		} finally {
			loading = false;
		}
	}

	async function loadTax() {
		taxLoading = true;
		taxError = null;
		try {
			tax = await reportsApi.taxSummary(localDayRange(from, to));
		} catch (err) {
			taxError = errorMessage(err, "No se pudo cargar el IVA");
		} finally {
			taxLoading = false;
		}
	}

	function apply(event: SubmitEvent) {
		event.preventDefault();
		load();
		loadTax();
	}

	onMount(() => {
		load();
		loadTax();
		companiesApi.ivaResponsible().then((value) => (ivaResponsible = value));
	});
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<Tabs
			label="Reportes"
			bind:value={tab}
			tabs={[
				{ id: "sales", label: "Ventas por día" },
				{ id: "tax", label: "IVA" },
				{ id: "top", label: "Más vendidos" },
				{ id: "stock", label: "Pocas existencias" },
			]}
		/>
		<div class="flex flex-wrap items-end gap-3">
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
			<Button onclick={exportTab} disabled={loading}>
				<FileSpreadsheet size={18} aria-hidden="true" />
				Exportar a Excel
			</Button>
		</div>
	</div>

	{#if tab === "sales"}
		{#if !loading && !error}
			<dl class="grid rounded-lg border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-border">
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Total del periodo</dt>
					<dd class="figure text-3xl font-semibold tracking-tight tabular-nums">{formatCOP(totalSales)}</dd>
				</div>
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Número de ventas</dt>
					<dd class="figure text-3xl font-semibold tabular-nums">{totalCount}</dd>
				</div>
				<div class="grid gap-1 p-5">
					<dt class="text-sm text-fg-muted">Venta promedio</dt>
					<dd class="figure text-3xl font-semibold tabular-nums">{formatCOP(totalCount > 0 ? totalSales / totalCount : 0)}</dd>
				</div>
			</dl>
		{/if}
		<Table label="Ventas por día" rows={sales.length} {loading} {error} onretry={load} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Día</th>
				<th class="text-right">Ventas</th>
				<th class="text-right">Bruto</th>
				<th class="text-right">Devoluciones</th>
				<th class="text-right">Neto</th>
			{/snippet}
			{#each sales as point (point.day)}
				<tr>
					<td class="capitalize">{formatDate(`${point.day}T12:00:00`)}</td>
					<td class="text-right">{point.count}</td>
					<td class="text-right tabular-nums">{formatCOP(point.gross)}</td>
					<td class="text-right tabular-nums">{negated(point.returns)}</td>
					<td class="text-right font-medium tabular-nums">{formatCOP(point.net)}</td>
				</tr>
			{/each}
		</Table>
	{:else if tab === "tax"}
		{#if !ivaResponsible}
			<Notice tone="warning">La empresa no es responsable de IVA</Notice>
		{/if}
		{#if !taxLoading && !taxError && tax && tax.historic.count > 0}
			<Notice tone="warning">
				{tax.historic.count} {tax.historic.count === 1 ? "venta" : "ventas"} ({formatCOP(tax.historic.total)}) anteriores al IVA no tienen desglose
			</Notice>
		{/if}
		<Table label="IVA por tarifa" rows={tax?.rows.length ?? 0} loading={taxLoading} error={taxError} onretry={loadTax} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Tarifa</th>
				<th class="text-right">Base</th>
				<th class="text-right">IVA</th>
				<th class="text-right">Total</th>
			{/snippet}
			{#if tax}
				{#each tax.rows as row (row.rate)}
					{@render amounts(TAX_RATE_LABEL[row.rate], formatCOP(row.base), formatCOP(row.tax), formatCOP(row.total), "font-medium")}
				{/each}
				{@render amounts("Devoluciones", negated(tax.returns.base), negated(tax.returns.tax), negated(tax.returns.total), "text-fg-muted")}
				{@render amounts("Neto", formatCOP(tax.net.base), formatCOP(tax.net.tax), formatCOP(tax.net.total), "font-semibold")}
			{/if}
		</Table>
	{:else if tab === "top"}
		<Table label="Productos más vendidos" rows={top.length} {loading} {error} onretry={load} empty="No hay ventas en este periodo">
			{#snippet head()}
				<th>Código</th>
				<th>Producto</th>
				<th class="text-right">Cantidad vendida</th>
				<th class="text-right">Ingresos</th>
				{#if hasProfit}<th class="text-right">Ganancia</th>{/if}
			{/snippet}
			{#each top as product (product.productId)}
				<tr>
					<td class="text-sm text-fg-muted">{product.code}</td>
					<td class="font-medium">{product.name}</td>
					<td class="text-right whitespace-nowrap">{product.quantity} {UNIT_LABEL[product.unit]}</td>
					<td class="text-right font-medium">{formatCOP(product.revenue)}</td>
					{#if hasProfit}
						<td class="text-right {product.profit != null && product.profit < 0 ? 'text-danger' : ''}">
							{product.profit == null ? "—" : formatCOP(product.profit)}
						</td>
					{/if}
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
				<th>Código</th>
				<th>Producto</th>
				<th class="text-right">Existencias</th>
				<th class="text-right">Mínimo</th>
			{/snippet}
			{#each lowStock as item (item.id)}
				<tr>
					<td class="text-sm text-fg-muted">{item.code}</td>
					<td class="font-medium">{item.name}</td>
					<td class="text-right whitespace-nowrap {item.quantity <= 0 ? 'font-medium text-danger' : ''}">
						{item.quantity <= 0 ? "Sin stock" : `${item.quantity} ${UNIT_LABEL[item.unit]}`}
					</td>
					<td class="text-right text-fg-muted">{item.minStock ?? LOW_STOCK_THRESHOLD}</td>
				</tr>
			{/each}
		</Table>
	{/if}
</div>

{#snippet amounts(label: string, base: string, tax: string, total: string, tone: string)}
	<tr class="tabular-nums {tone}">
		<td>{label}</td>
		<td class="text-right">{base}</td>
		<td class="text-right">{tax}</td>
		<td class="text-right">{total}</td>
	</tr>
{/snippet}
