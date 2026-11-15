<script lang="ts">
	import { onMount } from "svelte";
	import { countsApi, type CountDetail, type CountSummary } from "$lib/api/inventory";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { hasRole, MANAGER_ROLES } from "$lib/components/layout/nav";
	import { formatDateTime, STATUS_BADGE, UNIT_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	let { onreviewed }: { onreviewed: () => void } = $props();

	const rejectFormId = $props.id();

	let counts = $state<CountSummary[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let onlyPending = $state(true);
	let notice = $state<string | null>(null);

	let detailOpen = $state(false);
	let detail = $state<CountDetail | null>(null);
	let detailLoading = $state(false);
	let detailError = $state<string | null>(null);
	let approving = $state(false);
	let rejecting = $state(false);
	let reason = $state("");
	let rejectBusy = $state(false);
	let rejectError = $state<string | null>(null);

	const canReview = $derived(hasRole(MANAGER_ROLES, $authStore.user?.role));
	const visible = $derived(onlyPending ? counts.filter((c) => c.status === "PENDING") : counts);
	const reviewable = $derived(canReview && detail?.status === "PENDING");

	async function load() {
		loading = true;
		error = null;
		try {
			counts = await countsApi.list();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar los conteos";
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function open(id: string) {
		detailOpen = true;
		detail = null;
		detailLoading = true;
		detailError = null;
		try {
			detail = await countsApi.get(id);
		} catch (err) {
			detailError = err instanceof Error ? err.message : "No se pudo cargar el conteo";
		} finally {
			detailLoading = false;
		}
	}

	function reviewed(text: string) {
		notice = text;
		detailOpen = approving = rejecting = false;
		load();
		onreviewed();
	}

	async function approve(id: string) {
		await countsApi.approve(id);
		reviewed("Conteo aprobado: el stock se ajusto a lo contado");
	}

	function openReject() {
		reason = "";
		rejectError = null;
		rejecting = true;
	}

	async function reject(event: SubmitEvent) {
		event.preventDefault();
		if (!detail) return;
		rejectBusy = true;
		rejectError = null;
		try {
			await countsApi.reject(detail.id, reason.trim());
			reviewed("Conteo rechazado");
		} catch (err) {
			rejectError = err instanceof Error ? err.message : "No se pudo rechazar el conteo";
		} finally {
			rejectBusy = false;
		}
	}

	const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0");
	const differenceTone = (value: number) => (value > 0 ? "text-success" : value < 0 ? "text-danger" : "text-fg-muted");
</script>

<div class="flex min-h-0 flex-1 flex-col gap-4">
	<div class="flex items-center gap-3">
		<select bind:value={onlyPending} aria-label="Filtrar conteos" class="input w-auto">
			<option value={true}>Pendientes</option>
			<option value={false}>Todos</option>
		</select>
	</div>

	{#if notice}
		<Notice tone="success">{notice}</Notice>
	{/if}

	<Table
		label="Conteos fisicos"
		rows={visible.length}
		{loading}
		{error}
		onretry={load}
		empty={onlyPending ? "No hay conteos esperando aprobacion" : "Aun no se ha registrado ningun conteo"}
	>
		{#snippet head()}
			<th>Fecha</th>
			<th>Estado</th>
			<th>Registrado por</th>
			<th class="text-right">Productos</th>
			<th><span class="sr-only">Acciones</span></th>
		{/snippet}
		{#each visible as count (count.id)}
			{@const status = STATUS_BADGE[count.status]}
			<tr>
				<td class="whitespace-nowrap">{formatDateTime(count.createdAt)}</td>
				<td><Badge tone={status.tone}>{status.label}</Badge></td>
				<td>{count.createdBy.name}</td>
				<td class="text-right tabular-nums">{count._count.items}</td>
				<td class="py-1.5 text-right"><Button variant="ghost" onclick={() => open(count.id)}>Ver detalle</Button></td>
			</tr>
		{/each}
	</Table>
</div>

<Modal bind:open={detailOpen} title="Conteo fisico" size="lg">
	{#if detail}
		{@const status = STATUS_BADGE[detail.status]}
		<div class="grid gap-4">
			<dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
				<div>
					<dt class="text-sm text-fg-muted">Estado</dt>
					<dd><Badge tone={status.tone}>{status.label}</Badge></dd>
				</div>
				<div>
					<dt class="text-sm text-fg-muted">Registrado</dt>
					<dd>{detail.createdBy.name} · {formatDateTime(detail.createdAt)}</dd>
				</div>
				{#if detail.reviewedBy && detail.reviewedAt}
					<div>
						<dt class="text-sm text-fg-muted">Revisado</dt>
						<dd>{detail.reviewedBy.name} · {formatDateTime(detail.reviewedAt)}</dd>
					</div>
				{/if}
				{#if detail.notes}
					<div class="sm:col-span-2">
						<dt class="text-sm text-fg-muted">Notas</dt>
						<dd>{detail.notes}</dd>
					</div>
				{/if}
			</dl>
			<Table label="Productos contados" rows={detail.items.length} empty="El conteo no tiene productos">
				{#snippet head()}
					<th>Producto</th>
					<th class="text-right">Sistema</th>
					<th class="text-right">Fisico</th>
					<th class="text-right">Diferencia</th>
				{/snippet}
				{#each detail.items as item (item.id)}
					{@const difference = Number(item.difference)}
					<tr>
						<td>
							<span class="block font-medium">{item.product.name}</span>
							<span class="text-sm text-fg-muted">{item.product.code}</span>
						</td>
						<td class="text-right whitespace-nowrap tabular-nums">{Number(item.systemQuantity)} {UNIT_LABEL[item.product.unit]}</td>
						<td class="text-right whitespace-nowrap tabular-nums">{Number(item.physicalQuantity)} {UNIT_LABEL[item.product.unit]}</td>
						<td class="text-right font-medium tabular-nums {differenceTone(difference)}">{signed(difference)}</td>
					</tr>
				{/each}
			</Table>
		</div>
	{:else if detailLoading}
		<p role="status" class="py-8 text-center text-fg-muted">Cargando…</p>
	{:else if detailError}
		<Notice>{detailError}</Notice>
	{/if}
	{#snippet footer()}
		{#if reviewable}
			<Button variant="ghost" onclick={openReject}>Rechazar</Button>
			<Button variant="primary" onclick={() => (approving = true)}>Aprobar</Button>
		{:else}
			<Button variant="ghost" onclick={() => (detailOpen = false)}>Cerrar</Button>
		{/if}
	{/snippet}
</Modal>

{#if approving && detail}
	{@const id = detail.id}
	<ConfirmDialog title="Aprobar conteo" confirmLabel="Aprobar" onconfirm={() => approve(id)} onclose={() => (approving = false)}>
		El stock se ajustara a lo contado.
	</ConfirmDialog>
{/if}

<Modal bind:open={rejecting} title="Rechazar conteo" size="sm">
	<form id={rejectFormId} onsubmit={reject} class="grid gap-4">
		<Field label="Motivo" hint="Entre 5 y 300 caracteres">
			<textarea bind:value={reason} rows="3" required minlength="5" maxlength="300" class="input py-2"></textarea>
		</Field>
		{#if rejectError}
			<Notice>{rejectError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (rejecting = false)}>Cancelar</Button>
		<Button type="submit" form={rejectFormId} variant="danger" disabled={rejectBusy}>
			{rejectBusy ? "Rechazando…" : "Rechazar conteo"}
		</Button>
	{/snippet}
</Modal>
