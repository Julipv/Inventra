<script lang="ts">
	import { onMount } from "svelte";
	import { auditApi, type AuditEvent } from "$lib/api/audit";

	let events: AuditEvent[] = [];
	let loading = true;
	let error: string | null = null;

	async function load() {
		loading = true;
		try {
			events = await auditApi.recent(200);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cargar la auditoria";
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function formatDate(value: string) {
		return new Date(value).toLocaleString("es-CO");
	}

	function eventLabel(e: AuditEvent) {
		if (e.type === "SALE") return `Venta por ${e.user?.name || "—"}`;
		if (e.action === "PURCHASE") return `Compra por ${e.user?.name || "—"}`;
		if (e.action === "ADJUSTMENT") return `Ajuste por ${e.user?.name || "—"}`;
		return `${e.action} - ${e.user?.name || "—"}`;
	}

	function eventDescription(e: AuditEvent) {
		if (e.type === "SALE") {
			const total = Number((e.details as { total?: number }).total || 0);
			return `Total ${new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(total)}`;
		}
		const qty = Number((e.details as { quantity?: number }).quantity || 0);
		const productName = (e.details as { productName?: string }).productName || "";
		return `${qty} - ${productName}`;
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Auditoria</h1>
			<p>Ultimos {events.length} eventos del sistema</p>
		</div>
		<button class="ghost" on:click={load}>Refrescar</button>
	</header>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else if events.length === 0}
		<p class="muted">Sin eventos registrados</p>
	{:else}
		<ul class="timeline">
			{#each events as e (e.id)}
				<li class:critical={e.status === "REJECTED"}>
					<div class="when">{formatDate(e.at)}</div>
					<div class="what">
						<strong>{eventLabel(e)}</strong>
						<span>{eventDescription(e)}</span>
					</div>
					<span class="badge" class:sale={e.type === "SALE"}>{e.type}</span>
				</li>
			{/each}
		</ul>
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
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	button.ghost {
		padding: 9px 14px;
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 10px;
		cursor: pointer;
	}

	.timeline {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.timeline li {
		display: grid;
		grid-template-columns: 200px 1fr auto;
		gap: 14px;
		align-items: center;
		padding: 12px 16px;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 10px;
	}

	.timeline li.critical {
		border-color: rgba(239, 68, 68, 0.25);
	}

	.when {
		color: #94a3b8;
		font-size: 0.85rem;
	}

	.what {
		display: flex;
		flex-direction: column;
	}

	.what span {
		color: #94a3b8;
		font-size: 0.85rem;
	}

	.badge {
		padding: 3px 8px;
		background: rgba(255, 255, 255, 0.05);
		border-radius: 999px;
		font-size: 0.75rem;
	}

	.badge.sale {
		background: rgba(34, 197, 94, 0.15);
		color: #86efac;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}
</style>
