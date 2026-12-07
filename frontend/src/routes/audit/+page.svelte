<script lang="ts">
	import { onMount } from "svelte";
	import { RefreshCw } from "@lucide/svelte";
	import { auditApi, type AuditEvent } from "$lib/api/audit";
	import type { MovementType } from "$lib/api/inventory";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatCOP, formatDateTime, MOVEMENT_LABEL, STATUS_BADGE, errorMessage } from "$lib/format";

	const LIMIT = 200;

	let events = $state<AuditEvent[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	async function load() {
		loading = true;
		error = null;
		try {
			events = await auditApi.recent(LIMIT);
		} catch (err) {
			error = errorMessage(err, "No se pudo cargar la auditoría");
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const label = (e: AuditEvent) =>
		e.type === "SALE" ? "Venta" : e.type === "EMAIL" ? "Comprobante por correo" : (MOVEMENT_LABEL[e.action as MovementType] ?? e.action);

	type Details = { recipient?: string; saleNumber?: string | null; total?: number; itemsCount?: number; quantity?: number; productName?: string; items?: { productName: string; quantity: number }[] };
	const details = (e: AuditEvent) => e.details as Details;
	const plural = (n: number) => `${n} ${n === 1 ? "producto" : "productos"}`;
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-sm text-fg-muted">Últimos {LIMIT} eventos de ventas e inventario</p>
		<Button disabled={loading} onclick={load}>
			<RefreshCw size={18} aria-hidden="true" />
			Actualizar
		</Button>
	</div>

	<Table label="Auditoría" rows={events.length} {loading} {error} onretry={load} empty="Aún no hay eventos registrados">
		{#snippet head()}
			<th>Fecha</th>
			<th>Evento</th>
			<th>Detalle</th>
			<th>Usuario</th>
			<th>Revisado por</th>
			<th>Estado</th>
		{/snippet}
		{#each events as event (event.id)}
			{@const status = STATUS_BADGE[event.status] ?? { label: event.status, tone: "neutral" }}
			<tr>
				<td class="whitespace-nowrap">{formatDateTime(event.at)}</td>
				<td class="font-medium">{label(event)}</td>
				<td class="tabular-nums">
					{#if event.type === "SALE"}
						{@const d = details(event)}
						<details>
							<summary class="cursor-pointer">{formatCOP(d.total ?? 0)} · {plural(d.itemsCount ?? 0)}</summary>
							<ul class="mt-1 text-sm text-fg-muted">
								{#each d.items ?? [] as item, i (i)}
									<li>{item.quantity} × {item.productName}</li>
								{/each}
							</ul>
						</details>
					{:else if event.type === "EMAIL"}
						{@const d = details(event)}
						{d.saleNumber ? `${d.saleNumber} → ` : ""}{d.recipient ?? "—"}
					{:else}
						{details(event).quantity ?? 0} × {details(event).productName ?? "—"}
					{/if}
				</td>
				<td>{event.user?.name ?? "—"}</td>
				<td>{event.reviewedBy?.name ?? "—"}</td>
				<td><Badge tone={status.tone}>{status.label}</Badge></td>
			</tr>
		{/each}
	</Table>
</div>
