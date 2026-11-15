<script lang="ts">
	import { onMount } from "svelte";
	import { salesApi, type Sale } from "$lib/api/sales";

	let sales: Sale[] = [];
	let loading = true;
	let error: string | null = null;

	async function load() {
		loading = true;
		error = null;
		try {
			sales = (await salesApi.list()).items;
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar las ventas";
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function formatCurrency(value: number | string) {
		return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(value));
	}

	function formatDate(value: string) {
		return new Date(value).toLocaleString("es-CO");
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Ventas</h1>
			<p>{sales.length} ventas registradas</p>
		</div>
	</header>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else if sales.length === 0}
		<p class="muted">Aun no hay ventas registradas</p>
	{:else}
		<table>
			<thead>
				<tr>
					<th>Fecha</th>
					<th>ID</th>
					<th>Cajero</th>
					<th>Cliente</th>
					<th>Pago</th>
					<th class="right">Items</th>
					<th class="right">Total</th>
				</tr>
			</thead>
			<tbody>
				{#each sales as s (s.id)}
					<tr>
						<td>{formatDate(s.createdAt)}</td>
						<td><code>{s.id.slice(0, 8)}</code></td>
						<td>{s.createdBy?.name || "—"}</td>
						<td>{s.customer?.name || "Mostrador"}</td>
						<td><span class="badge">{s.paymentMethod}</span></td>
						<td class="right">{s.items?.length ?? "—"}</td>
						<td class="right"><strong>{formatCurrency(s.total)}</strong></td>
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

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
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

	.badge {
		padding: 3px 8px;
		background: rgba(34, 197, 94, 0.15);
		color: #86efac;
		border-radius: 999px;
		font-size: 0.75rem;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 2px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}
</style>
