<script lang="ts">
	import { onMount } from "svelte";
	import { cashApi, type CashSession, type CashSummary as Summary } from "$lib/api/cash";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ListState from "$lib/components/ui/ListState.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatCOP, formatDateTime } from "$lib/format";
	import { differenceLabel, differenceTone } from "$features/cash/cash";
	import CashSummary from "$features/cash/CashSummary.svelte";

	const PAGE_SIZE = 50;

	let sessions = $state<CashSession[]>([]);
	let nextCursor = $state<string | null>(null);
	let loading = $state(true);
	let loadingMore = $state(false);
	let error = $state<string | null>(null);
	let moreError = $state<string | null>(null);

	let detailOpen = $state(false);
	let detailTitle = $state("");
	let summary = $state<Summary | null>(null);
	let detailError = $state<string | null>(null);

	async function load() {
		loading = true;
		error = null;
		try {
			({ items: sessions, nextCursor } = await cashApi.list({ limit: PAGE_SIZE }));
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar las cajas";
		} finally {
			loading = false;
		}
	}

	async function loadMore() {
		if (!nextCursor) return;
		loadingMore = true;
		moreError = null;
		try {
			const page = await cashApi.list({ limit: PAGE_SIZE, cursor: nextCursor });
			sessions = [...sessions, ...page.items];
			nextCursor = page.nextCursor;
		} catch (err) {
			moreError = err instanceof Error ? err.message : "No se pudieron cargar mas cajas";
		} finally {
			loadingMore = false;
		}
	}

	async function openDetail(session: CashSession) {
		detailTitle = `Caja de ${session.user?.name ?? "—"}`;
		detailOpen = true;
		summary = null;
		detailError = null;
		try {
			summary = await cashApi.summary(session.id);
		} catch (err) {
			detailError = err instanceof Error ? err.message : "No se pudo cargar el resumen de la caja";
		}
	}

	onMount(load);
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<Table label="Cajas" rows={sessions.length} {loading} {error} onretry={load} empty="Aun no se ha abierto ninguna caja">
		{#snippet head()}
			<th>Cajero</th>
			<th>Apertura</th>
			<th>Cierre</th>
			<th class="text-right">Esperado</th>
			<th class="text-right">Contado</th>
			<th>Diferencia</th>
			<th><span class="sr-only">Acciones</span></th>
		{/snippet}
		{#each sessions as session (session.id)}
			<tr>
				<td>{session.user?.name ?? "—"}</td>
				<td class="whitespace-nowrap">{formatDateTime(session.openedAt)}</td>
				<td class="whitespace-nowrap">
					{#if session.closedAt}
						{formatDateTime(session.closedAt)}
					{:else}
						<Badge>Abierta</Badge>
					{/if}
				</td>
				<td class="text-right whitespace-nowrap">{session.expectedCash == null ? "—" : formatCOP(session.expectedCash)}</td>
				<td class="text-right whitespace-nowrap">{session.countedCash == null ? "—" : formatCOP(session.countedCash)}</td>
				<td>
					{#if session.difference != null}
						{@const difference = Number(session.difference)}
						<Badge tone={differenceTone(difference)}>{differenceLabel(difference)}</Badge>
					{:else}
						<span class="text-fg-muted">—</span>
					{/if}
				</td>
				<td class="py-1.5 text-right"><Button variant="ghost" onclick={() => openDetail(session)}>Ver detalle</Button></td>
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

<Modal bind:open={detailOpen} title={detailTitle} size="md">
	<ListState loading={!summary && !detailError} error={detailError} empty={false} emptyText="">
		{#if summary}
			<CashSummary {summary} />
		{/if}
	</ListState>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (detailOpen = false)}>Cerrar</Button>
	{/snippet}
</Modal>
