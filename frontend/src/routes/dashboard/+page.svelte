<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { authStore } from "$lib/stores/auth.store";
	import { companyStore } from "$lib/stores/company.store";
	import { reportsApi, type InventorySummary, type LowStockItem, type SalesByDayPoint } from "$lib/api/reports";

	let inventorySummary: InventorySummary | null = null;
	let lowStock: LowStockItem[] = [];
	let salesByDay: SalesByDayPoint[] = [];
	let loading = true;
	let error: string | null = null;

	$: if ($authStore.status === "unauthenticated") {
		goto("/login", { replaceState: true });
	}

	onMount(async () => {
		try {
			await companyStore.load();
			[inventorySummary, lowStock, salesByDay] = await Promise.all([
				reportsApi.inventorySummary(),
				reportsApi.lowStock(5),
				reportsApi.salesByDay(),
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar las metricas";
		} finally {
			loading = false;
		}
	});

	function formatCurrency(value: number) {
		return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
	}

	$: todaySales = salesByDay.at(-1) || { total: 0, count: 0 };
	$: last7 = salesByDay.slice(-7);
	$: maxSale = Math.max(1, ...last7.map((p) => p.total));
</script>

<div class="dashboard">
	<header>
		<h1>Dashboard</h1>
		{#if $companyStore.current}
			<p>{$companyStore.current.name}</p>
		{/if}
	</header>

	{#if loading}
		<p class="loading">Cargando metricas...</p>
	{:else if error}
		<p class="error">{error}</p>
	{:else}
		<div class="cards">
			<div class="card">
				<span class="label">Ventas de hoy</span>
				<strong>{formatCurrency(todaySales.total)}</strong>
				<small>{todaySales.count} {todaySales.count === 1 ? "venta" : "ventas"}</small>
			</div>
			<div class="card">
				<span class="label">SKUs activos</span>
				<strong>{inventorySummary?.totalSkus ?? 0}</strong>
				<small>{inventorySummary?.outOfStock ?? 0} sin stock</small>
			</div>
			<div class="card">
				<span class="label">Valor inventario</span>
				<strong>{formatCurrency(inventorySummary?.totalValue ?? 0)}</strong>
				<small>Precio x existencia</small>
			</div>
			<div class="card">
				<span class="label">Stock bajo</span>
				<strong>{lowStock.length}</strong>
				<small>Productos con &le; 5 unidades</small>
			</div>
		</div>

		<section>
			<h2>Ventas ultimos 7 dias</h2>
			{#if last7.length === 0}
				<p class="muted">Aun no hay ventas registradas</p>
			{:else}
				<div class="bars">
					{#each last7 as point}
						<div class="bar-wrap" title={`${point.day}: ${formatCurrency(point.total)} (${point.count})`}>
							<div class="bar" style="height: {(point.total / maxSale) * 100}%"></div>
							<small>{point.day.slice(5)}</small>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<section>
			<h2>Productos con stock bajo</h2>
			{#if lowStock.length === 0}
				<p class="muted">No hay productos con stock bajo</p>
			{:else}
				<ul class="stock-list">
					{#each lowStock.slice(0, 8) as item}
						<li>
							<span>{item.name} <small>({item.code})</small></span>
							<strong class:critical={item.quantity <= 0}>{item.quantity}</strong>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</div>

<style>
	.dashboard {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}

	header h1 {
		margin: 0;
		font-size: 1.8rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.loading,
	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}

	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 14px;
	}

	.card {
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 14px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.label {
		color: #94a3b8;
		font-size: 0.85rem;
	}

	.card strong {
		font-size: 1.6rem;
	}

	.card small {
		color: #64748b;
		font-size: 0.8rem;
	}

	section h2 {
		margin: 0 0 14px;
		font-size: 1.05rem;
		color: #cbd5e1;
	}

	.bars {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		height: 160px;
		padding: 14px;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 14px;
	}

	.bar-wrap {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 6px;
		height: 100%;
	}

	.bar {
		width: 100%;
		background: linear-gradient(180deg, #22c55e 0%, #16a34a 100%);
		border-radius: 6px 6px 0 0;
		min-height: 4px;
		transition: height 0.4s ease;
	}

	.bar-wrap small {
		color: #64748b;
		font-size: 0.75rem;
	}

	.stock-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.stock-list li {
		display: flex;
		justify-content: space-between;
		padding: 12px 16px;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 10px;
	}

	.stock-list small {
		color: #64748b;
	}

	.critical {
		color: #ef4444;
	}
</style>
