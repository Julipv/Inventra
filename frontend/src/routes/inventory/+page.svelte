<script lang="ts">
	import { onMount } from "svelte";
	import { ArrowLeftRight, ClipboardList, Minus, PencilLine, Plus, Search } from "@lucide/svelte";
	import { countsApi, inventoryApi, type Movement, type StockItem } from "$lib/api/inventory";
	import { companiesApi } from "$lib/api";
	import Counts from "$features/inventory/Counts.svelte";
	import MovementDialog from "$features/inventory/MovementDialog.svelte";
	import type { Direction } from "$features/inventory/movement";
	import Help from "$lib/components/ui/Help.svelte";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import Tabs from "$lib/components/ui/Tabs.svelte";
	import { hasRole, MANAGER_ROLES } from "$lib/components/layout/nav";
	import { formatDateTime, MOVEMENT_LABEL, UNIT_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	const countFormId = $props.id();

	let tab = $state<"stock" | "pending" | "counts">("stock");
	let stock = $state<StockItem[]>([]);
	let pending = $state<Movement[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let pendingLoading = $state(false);
	let pendingError = $state<string | null>(null);
	let search = $state("");
	let notice = $state<{ tone: "success" | "danger"; text: string } | null>(null);
	let reviewing = $state<string | null>(null);

	let movementOpen = $state(false);
	let movementProduct = $state<string | null>(null);
	let movementMode = $state<Direction | null>(null);
	// Si falla la consulta se asume que exige aprobación: la UI solo informa, el backend decide.
	let approvalsRequired = $state(true);
	let countOpen = $state(false);
	let counted = $state<Record<string, number | null>>({});
	let countNotes = $state("");
	let countSearch = $state("");
	let formError = $state<string | null>(null);
	let submitting = $state(false);

	const role = $derived($authStore.user?.role);
	const canReview = $derived(hasRole(MANAGER_ROLES, role));
	const autoApplies = $derived(role === "ADMIN" || !approvalsRequired);
	const tabs = $derived([
		{ id: "stock" as const, label: "Existencias" },
		...(canReview && (approvalsRequired || pending.length) ? [{ id: "pending" as const, label: "Por aprobar", count: pending.length }] : []),
		{ id: "counts" as const, label: "Conteos" },
	]);

	const matches = (item: StockItem, term: string) =>
		!term || item.product.name.toLowerCase().includes(term) || item.product.code.toLowerCase().includes(term);
	const filteredStock = $derived(stock.filter((s) => matches(s, search.trim().toLowerCase())));
	const countRows = $derived(stock.filter((s) => matches(s, countSearch.trim().toLowerCase())));
	const countItems = $derived(
		Object.entries(counted)
			.filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] >= 0)
			.map(([productId, physicalQuantity]) => ({ productId, physicalQuantity })),
	);

	async function loadStock() {
		loading = true;
		error = null;
		try {
			stock = await inventoryApi.getStock();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cargar el inventario";
		} finally {
			loading = false;
		}
	}

	async function loadPending() {
		pendingLoading = true;
		pendingError = null;
		try {
			pending = await inventoryApi.pendingMovements();
		} catch (err) {
			pendingError = err instanceof Error ? err.message : "No se pudieron cargar los pendientes";
		} finally {
			pendingLoading = false;
		}
	}

	onMount(() => {
		companiesApi.policy().then((p) => (approvalsRequired = p.requireMovementApproval), () => {});
		loadStock();
		if (canReview) loadPending();
	});

	function openMovement(productId: string | null = null, mode: Direction | null = null) {
		movementProduct = productId;
		movementMode = mode;
		movementOpen = true;
	}

	function movementDone(text: string) {
		notice = { tone: "success", text };
		loadStock();
		if (canReview) loadPending();
	}

	function openCount() {
		counted = {};
		countNotes = "";
		countSearch = "";
		formError = null;
		countOpen = true;
	}

	async function run(action: () => Promise<string>) {
		submitting = true;
		formError = null;
		try {
			notice = { tone: "success", text: await action() };
			countOpen = false;
			loadStock();
			if (canReview) loadPending();
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo registrar";
		} finally {
			submitting = false;
		}
	}

	function submitCount(event: SubmitEvent) {
		event.preventDefault();
		if (countItems.length === 0) {
			formError = "Ingresa la cantidad contada de al menos un producto";
			return;
		}
		run(async () => {
			const count = await countsApi.create({ items: countItems, notes: countNotes.trim() || undefined });
			return count.status === "APPROVED"
				? `Conteo de ${countItems.length} productos aplicado al stock`
				: `Conteo de ${countItems.length} productos enviado a aprobación`;
		});
	}

	async function review(m: Movement, decision: "approve" | "reject") {
		reviewing = m.id;
		notice = null;
		try {
			await (decision === "approve" ? inventoryApi.approveMovement(m.id) : inventoryApi.rejectMovement(m.id));
			pending = pending.filter((x) => x.id !== m.id);
			if (decision === "approve") loadStock();
		} catch (err) {
			notice = { tone: "danger", text: err instanceof Error ? err.message : "No se pudo revisar el movimiento" };
		} finally {
			reviewing = null;
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<Tabs label="Vistas de inventario" bind:value={tab} {tabs} />
		<div class="ml-auto flex gap-2">
			<Button onclick={openCount}>
				<ClipboardList size={18} aria-hidden="true" />
				Conteo físico
			</Button>
			<Button variant="primary" onclick={() => openMovement()}>
				<ArrowLeftRight size={18} aria-hidden="true" />
				Nuevo movimiento
			</Button>
			<Help title="Inventario">
				Aquí ves cuánto hay de cada producto. Usa <b>+</b> cuando entra mercancía, <b>−</b> cuando sale algo sin venderse
				(vencido, dañado, perdido) y <b>✎</b> para corregir la cantidad después de contar. Las ventas descuentan el stock solas.
			</Help>
		</div>
	</div>

	{#if notice}
		<Notice tone={notice.tone}>{notice.text}</Notice>
	{/if}

	{#if tab === "stock"}
		<div class="relative w-full max-w-sm">
			<Search size={18} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
			<input bind:value={search} type="search" placeholder="Buscar por nombre o código" aria-label="Buscar por nombre o código" class="input pl-10" />
		</div>
		<Table
			label="Existencias"
			rows={filteredStock.length}
			{loading}
			{error}
			onretry={loadStock}
			empty={search ? `Ningún producto coincide con "${search}"` : "Aún no hay existencias registradas"}
		>
			{#snippet head()}
				<th>Código</th>
				<th>Producto</th>
				<th class="text-right">Existencias</th>
				<th class="text-right"><span class="sr-only">Acciones</span></th>
			{/snippet}
			{#each filteredStock as item (item.productId)}
				{@const quantity = Number(item.quantity)}
				<tr>
					<td class="text-sm text-fg-muted">{item.product.code}</td>
					<td class="font-medium">{item.product.name}</td>
					<td class="text-right whitespace-nowrap tabular-nums">
						{#if quantity <= 0}
							<span class="font-medium text-danger">Sin stock</span>
						{:else}
							<span class="text-lg font-semibold">{quantity}</span>
							<span class="text-sm text-fg-muted">{UNIT_LABEL[item.product.unit]}</span>
						{/if}
					</td>
					<td class="py-1 text-right whitespace-nowrap">
						<Button variant="ghost" iconOnly aria-label="Sumar a {item.product.name}" title="Sumar al stock" onclick={() => openMovement(item.productId, "in")}>
							<Plus size={18} aria-hidden="true" class="text-success" />
						</Button>
						<Button variant="ghost" iconOnly aria-label="Restar de {item.product.name}" title="Restar del stock" disabled={quantity <= 0} onclick={() => openMovement(item.productId, "out")}>
							<Minus size={18} aria-hidden="true" class="text-danger" />
						</Button>
						<Button variant="ghost" iconOnly aria-label="Corregir cantidad de {item.product.name}" title="Corregir cantidad" onclick={() => openMovement(item.productId, "set")}>
							<PencilLine size={18} aria-hidden="true" />
						</Button>
					</td>
				</tr>
			{/each}
		</Table>
	{:else if tab === "pending"}
		<Table
			label="Movimientos por aprobar"
			rows={pending.length}
			loading={pendingLoading}
			error={pendingError}
			onretry={loadPending}
			empty="No hay movimientos esperando aprobación"
		>
			{#snippet head()}
				<th>Fecha</th>
				<th>Tipo</th>
				<th>Producto</th>
				<th class="text-right">Cantidad</th>
				<th>Registrado por</th>
				<th>Notas</th>
				<th><span class="sr-only">Acciones</span></th>
			{/snippet}
			{#each pending as m (m.id)}
				<tr>
					<td class="whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
					<td><Badge>{MOVEMENT_LABEL[m.type]}</Badge></td>
					<td class="font-medium">{m.product?.name ?? "—"}</td>
					<td class="text-right">{Number(m.quantity)}</td>
					<td>{m.createdBy?.name ?? "—"}</td>
					<td class="max-w-64 text-fg-muted">{m.notes || "—"}</td>
					<td class="py-1.5 text-right whitespace-nowrap">
						<Button variant="ghost" disabled={reviewing === m.id} onclick={() => review(m, "reject")}>Rechazar</Button>
						<Button disabled={reviewing === m.id} onclick={() => review(m, "approve")}>Aprobar</Button>
					</td>
				</tr>
			{/each}
		</Table>
	{:else}
		<Counts onreviewed={loadStock} />
	{/if}
</div>

<MovementDialog bind:open={movementOpen} {stock} productId={movementProduct} mode={movementMode} {role} {autoApplies} ondone={movementDone} />

<Modal bind:open={countOpen} title="Conteo físico" size="lg">
	<form id={countFormId} onsubmit={submitCount} class="grid gap-4">
		<p class="text-fg-muted">Escribe lo que contaste en el estante. Los productos sin cantidad no se incluyen.</p>
		<div class="relative">
			<Search size={18} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
			<input bind:value={countSearch} type="search" placeholder="Buscar producto a contar" aria-label="Buscar producto a contar" class="input pl-10" />
		</div>
		<ul class="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
			{#each countRows as item (item.productId)}
				<li class="flex items-center justify-between gap-4 px-4 py-2">
					<span class="min-w-0">
						<span class="block truncate font-medium">{item.product.name}</span>
						<span class="text-sm text-fg-muted tabular-nums">
							{item.product.code} · Sistema: {Number(item.quantity)} {UNIT_LABEL[item.product.unit]}
						</span>
					</span>
					<input
						bind:value={counted[item.productId]}
						type="number"
						min="0"
						step="0.01"
						aria-label="Cantidad contada de {item.product.name}"
						class="input w-28 shrink-0 text-right tabular-nums"
					/>
				</li>
			{:else}
				<li class="px-4 py-8 text-center text-fg-muted">Ningún producto coincide</li>
			{/each}
		</ul>
		<Field label="Notas (opcional)">
			<input bind:value={countNotes} maxlength="500" class="input" />
		</Field>
		{#if formError}
			<Notice>{formError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (countOpen = false)}>Cancelar</Button>
		<Button type="submit" form={countFormId} variant="primary" disabled={submitting}>
			{submitting ? "Enviando…" : `Enviar conteo (${countItems.length})`}
		</Button>
	{/snippet}
</Modal>
