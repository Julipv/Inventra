<script lang="ts">
	import { onMount } from "svelte";
	import { resolve } from "$app/paths";
	import { reportsApi, type InventorySummary, type LowStockItem, type SalesByDayPoint } from "$lib/api/reports";
	import ListState from "$lib/components/ui/ListState.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { ADMIN_ROLES, hasRole } from "$lib/components/layout/nav";
	import { formatCOP, formatCOPShort, formatWeekday, localDay, LOW_STOCK_THRESHOLD, UNIT_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";
	import { companyStore } from "$lib/stores/company.store";

	let summary = $state<InventorySummary | null>(null);
	let lowStock = $state<LowStockItem[]>([]);
	let salesByDay = $state<SalesByDayPoint[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	// El reporte omite los dias sin ventas: la semana se arma completa con ceros.
	const week = $derived.by(() => {
		const byDay = new Map(salesByDay.map((p) => [p.day, p]));
		return Array.from({ length: 7 }, (_, i) => {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local scratch date, not reactive state
			const date = new Date();
			date.setDate(date.getDate() - 6 + i);
			const point = byDay.get(localDay(date));
			return { label: formatWeekday(date), total: point?.total ?? 0, count: point?.count ?? 0 };
		});
	});
	const today = $derived(week[6]);
	const weekMax = $derived(Math.max(1, ...week.map((d) => d.total)));

	async function load() {
		loading = true;
		error = null;
		try {
			[summary, lowStock, salesByDay] = await Promise.all([
				reportsApi.inventorySummary(),
				reportsApi.lowStock(LOW_STOCK_THRESHOLD),
				reportsApi.salesByDay(),
				hasRole(ADMIN_ROLES, $authStore.user?.role) && companyStore.load(),
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar las metricas";
		} finally {
			loading = false;
		}
	}

	onMount(load);
</script>

<div class="mx-auto grid max-w-6xl gap-6">
	{#if $companyStore.current}
		<p class="text-fg-muted">{$companyStore.current.name}</p>
	{/if}

	<ListState {loading} {error} onretry={load} empty={false} emptyText="">
		<dl class="grid rounded-xl border border-border bg-surface sm:grid-cols-[1.4fr_1fr_1fr_1fr] sm:divide-x sm:divide-border">
			<div class="grid gap-1 p-5">
				<dt class="text-sm text-fg-muted">Ventas de hoy</dt>
				<dd class="text-3xl font-semibold tracking-tight tabular-nums">{formatCOP(today.total)}</dd>
				<dd class="text-sm text-fg-muted tabular-nums">{today.count} {today.count === 1 ? "venta" : "ventas"}</dd>
			</div>
			<div class="grid content-start gap-1 p-5">
				<dt class="text-sm text-fg-muted">Valor del inventario</dt>
				<dd class="text-xl font-semibold tabular-nums">{formatCOP(summary?.totalValue ?? 0)}</dd>
			</div>
			<div class="grid content-start gap-1 p-5">
				<dt class="text-sm text-fg-muted">Productos activos</dt>
				<dd class="text-xl font-semibold tabular-nums">{summary?.totalSkus ?? 0}</dd>
			</div>
			<div class="grid content-start gap-1 p-5">
				<dt class="text-sm text-fg-muted">Sin existencias</dt>
				<dd class="text-xl font-semibold tabular-nums {summary?.outOfStock ? 'text-danger' : ''}">
					{summary?.outOfStock ?? 0}
				</dd>
			</div>
		</dl>

		<div class="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
			<Panel title="Ventas de la semana">
				<ol class="grid h-56 grid-cols-7 items-end gap-3">
					{#each week as day, i (day.label)}
						<li class="flex h-full flex-col justify-end gap-2 text-center">
							<span class="sr-only">{day.label}: {formatCOP(day.total)}, {day.count} ventas</span>
							<span class="text-xs text-fg-muted tabular-nums" aria-hidden="true">
								{day.total > 0 ? formatCOPShort(day.total) : ""}
							</span>
							<span
								class="rounded-t-md {i === 6 ? 'bg-accent' : 'bg-[color-mix(in_srgb,var(--accent)_40%,var(--surface-2))]'}"
								style="height: {Math.max(2, (day.total / weekMax) * 100)}%"
								aria-hidden="true"
							></span>
							<span class="text-xs capitalize {i === 6 ? 'font-medium text-fg' : 'text-fg-muted'}" aria-hidden="true">
								{day.label}
							</span>
						</li>
					{/each}
				</ol>
			</Panel>

			<Panel title="Pocas existencias" description="{LOW_STOCK_THRESHOLD} unidades o menos">
				{#snippet actions()}
					<a href={resolve("/inventory")} class="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-accent hover:bg-surface-2">
						Ver inventario
					</a>
				{/snippet}
				{#if lowStock.length === 0}
					<p class="py-8 text-center text-fg-muted">Todos los productos tienen existencias suficientes</p>
				{:else}
					<ul class="-my-2 divide-y divide-border">
						{#each lowStock.slice(0, 8) as item (item.id)}
							<li class="flex items-baseline justify-between gap-4 py-2.5">
								<span class="min-w-0">
									<span class="block truncate font-medium">{item.name}</span>
									<span class="text-xs text-fg-muted">{item.code}</span>
								</span>
								<span class="shrink-0 tabular-nums {item.quantity <= 0 ? 'font-medium text-danger' : ''}">
									{item.quantity <= 0 ? "Sin stock" : `${item.quantity} ${UNIT_LABEL[item.unit]}`}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</Panel>
		</div>
	</ListState>
</div>
