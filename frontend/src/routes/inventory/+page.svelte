<script lang="ts">
	import { onMount } from "svelte";
	import { ClipboardList, Plus, Search } from "@lucide/svelte";
	import {
		APPROVAL_TYPES,
		countsApi,
		inventoryApi,
		MOVEMENT_TYPES,
		type Movement,
		type NewMovementType,
		type StockItem,
	} from "$lib/api/inventory";
	import Counts from "$features/inventory/Counts.svelte";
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

	type MovementForm = { productId: string; type: NewMovementType; quantity: number | null; unitPrice: number | null; notes: string };

	const movementFormId = $props.id();
	const countFormId = `${movementFormId}-count`;
	const emptyMovement = (): MovementForm => ({ productId: "", type: "PURCHASE", quantity: null, unitPrice: null, notes: "" });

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
	let movement = $state<MovementForm>(emptyMovement());
	let countOpen = $state(false);
	let counted = $state<Record<string, number | null>>({});
	let countNotes = $state("");
	let countSearch = $state("");
	let formError = $state<string | null>(null);
	let submitting = $state(false);

	const role = $derived($authStore.user?.role);
	const canReview = $derived(hasRole(MANAGER_ROLES, role));
	const movementTypes = $derived(MOVEMENT_TYPES.filter((t) => t !== "RETURN" || role !== "WORKER"));
	const tabs = $derived([
		{ id: "stock" as const, label: "Existencias" },
		...(canReview ? [{ id: "pending" as const, label: "Por aprobar", count: pending.length }] : []),
		{ id: "counts" as const, label: "Conteos" },
	]);
	const needsApproval = $derived(APPROVAL_TYPES.includes(movement.type));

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
		loadStock();
		if (canReview) loadPending();
	});

	function openMovement() {
		movement = emptyMovement();
		formError = null;
		movementOpen = true;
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
			movementOpen = countOpen = false;
			loadStock();
			if (canReview) loadPending();
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo registrar";
		} finally {
			submitting = false;
		}
	}

	function submitMovement(event: SubmitEvent) {
		event.preventDefault();
		const { productId, type, quantity, unitPrice, notes } = movement;
		if (!quantity || quantity <= 0) {
			formError = "La cantidad debe ser mayor a cero";
			return;
		}
		run(async () => {
			const created = await inventoryApi.createMovement({
				product_id: productId,
				type,
				quantity,
				unit_price: type === "PURCHASE" && unitPrice != null ? unitPrice : undefined,
				notes: notes.trim() || undefined,
			});
			return created.status === "PENDING"
				? `${MOVEMENT_LABEL[type]} enviada a aprobacion`
				: `${MOVEMENT_LABEL[type]} registrada`;
		});
	}

	function submitCount(event: SubmitEvent) {
		event.preventDefault();
		if (countItems.length === 0) {
			formError = "Ingresa la cantidad contada de al menos un producto";
			return;
		}
		run(async () => {
			await countsApi.create({ items: countItems, notes: countNotes.trim() || undefined });
			return `Conteo de ${countItems.length} productos enviado a aprobacion`;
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
				Conteo fisico
			</Button>
			<Button variant="primary" onclick={openMovement}>
				<Plus size={18} aria-hidden="true" />
				Registrar movimiento
			</Button>
		</div>
	</div>

	{#if notice}
		<Notice tone={notice.tone}>{notice.text}</Notice>
	{/if}

	{#if tab === "stock"}
		<div class="relative w-full max-w-sm">
			<Search size={18} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
			<input bind:value={search} type="search" placeholder="Buscar por nombre o codigo" aria-label="Buscar por nombre o codigo" class="input pl-10" />
		</div>
		<Table
			label="Existencias"
			rows={filteredStock.length}
			{loading}
			{error}
			onretry={loadStock}
			empty={search ? `Ningun producto coincide con "${search}"` : "Aun no hay existencias registradas"}
		>
			{#snippet head()}
				<th>Codigo</th>
				<th>Producto</th>
				<th class="text-right">Existencias</th>
			{/snippet}
			{#each filteredStock as item (item.productId)}
				{@const quantity = Number(item.quantity)}
				<tr>
					<td class="text-sm text-fg-muted">{item.product.code}</td>
					<td class="font-medium">{item.product.name}</td>
					<td class="text-right whitespace-nowrap {quantity <= 0 ? 'font-medium text-danger' : ''}">
						{quantity <= 0 ? "Sin stock" : `${quantity} ${UNIT_LABEL[item.product.unit]}`}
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
			empty="No hay movimientos esperando aprobacion"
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

<Modal bind:open={movementOpen} title="Registrar movimiento">
	<form id={movementFormId} onsubmit={submitMovement} class="grid gap-4 sm:grid-cols-2">
		<Field label="Producto" class="sm:col-span-2">
			<select bind:value={movement.productId} required class="input">
				<option value="" disabled>Elige un producto</option>
				{#each stock as item (item.productId)}
					<option value={item.productId}>{item.product.name} · {item.product.code}</option>
				{/each}
			</select>
		</Field>
		<Field label="Tipo" class="sm:col-span-2" hint={needsApproval ? "Queda pendiente hasta que un supervisor lo apruebe" : undefined}>
			<select bind:value={movement.type} class="input">
				{#each movementTypes as type (type)}
					<option value={type}>{MOVEMENT_LABEL[type]}</option>
				{/each}
			</select>
		</Field>
		<Field label="Cantidad">
			<input bind:value={movement.quantity} type="number" min="0.01" step="0.01" required class="input tabular-nums" />
		</Field>
		{#if movement.type === "PURCHASE"}
			<Field label="Costo unitario (opcional)">
				<input bind:value={movement.unitPrice} type="number" min="0" step="any" class="input tabular-nums" />
			</Field>
		{/if}
		<Field label="Notas (opcional)" class="sm:col-span-2">
			<textarea bind:value={movement.notes} rows="2" maxlength="500" class="input py-2"></textarea>
		</Field>
		{#if formError}
			<div class="sm:col-span-2"><Notice>{formError}</Notice></div>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (movementOpen = false)}>Cancelar</Button>
		<Button type="submit" form={movementFormId} variant="primary" disabled={submitting}>
			{submitting ? "Registrando…" : "Registrar"}
		</Button>
	{/snippet}
</Modal>

<Modal bind:open={countOpen} title="Conteo fisico" size="lg">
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
				<li class="px-4 py-8 text-center text-fg-muted">Ningun producto coincide</li>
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
