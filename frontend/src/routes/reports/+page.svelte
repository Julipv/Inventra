<script lang="ts">
	import { onMount } from "svelte";
	import { reportsApi, type LowStockItem, type SalesByDayPoint, type TopProduct } from "$lib/api/reports";

	let tab: "sales" | "top" | "inventory" = "sales";
	let sales: SalesByDayPoint[] = [];
	let top: TopProduct[] = [];
	let lowStock: LowStockItem[] = [];
	let loading = true;
	let error: string | null = null;

	let from: string = "";
	let to: string = "";

	function todayISO() {
		return new Date().toISOString().slice(0, 10);
	}

	function thirtyDaysAgo() {
		const d = new Date();
		d.setDate(d.getDate() - 30);
		return d.toISOString().slice(0, 10);
	}

	async function load() {
		loading = true;
		error = null;
		try {
			const params = { from: from || undefined, to: to || undefined };
			[sales, top, lowStock] = await Promise.all([
				reportsApi.salesByDay(params),
				reportsApi.topProducts({ ...params, limit: 10 }),
				reportsApi.lowStock(5),
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar los reportes";
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		from = thirtyDaysAgo();
		to = todayISO();
		load();
	});

	function formatCurrency(value: number) {
		return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
	}

	$: totalSales = sales.reduce((s, p) => s + p.total, 0);
	$: totalCount = sales.reduce((s, p) => s + p.count, 0);
</script>

<div class="page">
	<header>
		<div>
			<h1>Reportes</h1>
			<p>Analisis operativo del negocio</p>
		</div>
		<div class="filters">
			<label>
				<span>Desde</span>
				<input type="date" bind:value={from} />
			</label>
			<label>
				<span>Hasta</span>
				<input type="date" bind:value={to} />
			</label>
			<button class="primary" on:click={load}>Aplicar</button>
		</div>
	</header>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	<nav class="tabs">
		<button class:active={tab === "sales"} on:click={() => (tab = "sales")}>Ventas</button>
		<button class:active={tab === "top"} on:click={() => (tab = "top")}>Top productos</button>
		<button class:active={tab === "inventory"} on:click={() => (tab = "inventory")}>Stock bajo</button>
	</nav>

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else if tab === "sales"}
		<div class="cards">
			<div class="card">
				<span>Total periodo</span>
				<strong>{formatCurrency(totalSales)}</strong>
			</div>
			<div class="card">
				<span>Numero de ventas</span>
				<strong>{totalCount}</strong>
			</div>
			<div class="card">
				<span>Promedio</span>
				<strong>{formatCurrency(totalCount > 0 ? totalSales / totalCount : 0)}</strong>
			</div>
		</div>
		<table>
			<thead>
				<tr>
					<th>Dia</th>
					<th class="right">Ventas</th>
					<th class="right">Total</th>
				</tr>
			</thead>
			<tbody>
				{#each sales as p}
					<tr>
						<td>{p.day}</td>
						<td class="right">{p.count}</td>
						<td class="right">{formatCurrency(p.total)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else if tab === "top"}
		<table>
			<thead>
				<tr>
					<th>Codigo</th>
					<th>Producto</th>
					<th class="right">Cantidad vendida</th>
					<th class="right">Ingresos</th>
				</tr>
			</thead>
			<tbody>
				{#each top as p}
					<tr>
						<td><code>{p.code}</code></td>
						<td>{p.name}</td>
						<td class="right">{p.quantity.toFixed(2)} {p.unit}</td>
						<td class="right"><strong>{formatCurrency(p.revenue)}</strong></td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<table>
			<thead>
				<tr>
					<th>Codigo</th>
					<th>Producto</th>
					<th>Unidad</th>
					<th class="right">Existencia</th>
				</tr>
			</thead>
			<tbody>
				{#each lowStock as p}
					<tr>
						<td><code>{p.code}</code></td>
						<td>{p.name}</td>
						<td>{p.unit}</td>
						<td class="right" class:critical={p.quantity <= 0}>{p.quantity}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 12px;
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.filters {
		display: flex;
		gap: 8px;
		align-items: flex-end;
	}

	.filters label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.78rem;
		color: #94a3b8;
	}

	input {
		padding: 8px 10px;
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	button.primary {
		padding: 9px 14px;
		background: #22c55e;
		color: white;
		border: none;
		border-radius: 10px;
		font-weight: 600;
		cursor: pointer;
	}

	.tabs {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
	}

	.tabs button {
		padding: 10px 18px;
		background: transparent;
		color: #94a3b8;
		border: none;
		border-bottom: 2px solid transparent;
		cursor: pointer;
		font-weight: 500;
	}

	.tabs button.active {
		color: #22c55e;
		border-bottom-color: #22c55e;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 12px;
	}

	.card {
		padding: 16px;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 12px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.card span {
		color: #94a3b8;
		font-size: 0.85rem;
	}

	.card strong {
		font-size: 1.4rem;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 12px;
		overflow: hidden;
	}

	th,
	td {
		text-align: left;
		padding: 12px 14px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.04);
	}

	th {
		font-size: 0.78rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: #94a3b8;
	}

	.right {
		text-align: right;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 2px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}

	.critical {
		color: #ef4444;
		font-weight: 600;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}
</style>
