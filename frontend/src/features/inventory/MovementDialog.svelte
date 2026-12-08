<script lang="ts">
	import SearchInput from "$lib/components/ui/SearchInput.svelte";
	import { ArrowRight, Minus, PencilLine, Plus } from "@lucide/svelte";
	import { inventoryApi, type NewMovementType, type StockItem } from "$lib/api/inventory";
	import { providersApi, type Provider } from "$lib/api/company";
	import { MANAGER_ROLES } from "$lib/components/layout/nav";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Help from "$lib/components/ui/Help.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { UNIT_LABEL, errorMessage, formatCOP } from "$lib/format";
	import { appliesNow, previewStock, reasonsFor, type Direction } from "./movement";

	let {
		open = $bindable(false),
		stock,
		productId = null,
		mode = null,
		role,
		autoApplies,
		ondone,
	}: {
		open?: boolean;
		stock: StockItem[];
		productId?: string | null;
		mode?: Direction | null;
		role: string | undefined;
		autoApplies: boolean;
		ondone: (message: string) => void;
	} = $props();

	const formId = $props.id();
	const DIRECTIONS = [
		{ id: "in" as const, label: "Sumar al stock", note: "Entra mercancía", icon: Plus },
		{ id: "out" as const, label: "Restar del stock", note: "Sale sin venderse", icon: Minus },
		{ id: "set" as const, label: "Corregir", note: "Contaste y no cuadra", icon: PencilLine },
	];

	let direction = $state<Direction>("in");
	let selectedId = $state("");
	let type = $state<NewMovementType>("PURCHASE");
	let quantity = $state<number | null>(null);
	let unitPrice = $state<number | null>(null);
	let notes = $state("");
	let search = $state("");
	let error = $state<string | null>(null);
	let submitting = $state(false);
	// Existencia leída del servidor justo antes de guardar una corrección.
	let liveQty = $state<number | null>(null);
	// Entrada por compra: proveedor (opcional), de dónde salió el precio sugerido y si pasa a ser el costo.
	let providers = $state<Provider[]>([]);
	let providerId = $state("");
	let priceSource = $state<"provider" | "product" | null>(null);
	let updateCost = $state(true);
	let costRequest = 0;

	// Reinicia el formulario cada vez que se abre, con lo que venga preseleccionado desde la fila.
	$effect(() => {
		if (!open) return;
		direction = mode ?? "in";
		selectedId = productId ?? "";
		quantity = unitPrice = liveQty = null;
		type = reasonsFor(mode ?? "in", role)[0]?.type ?? "PURCHASE";
		notes = search = "";
		error = null;
		priceSource = null;
		updateCost = true;
		providersApi
			.list()
			.then((list) => (providers = list))
			.catch(() => (providers = []));
	});

	const reasons = $derived(reasonsFor(direction, role));
	// Corregir usa ajustes: requiere el mismo permiso que un ajuste en contra.
	const allowed = $derived(direction === "set" ? reasonsFor("out", role).some((r) => r.type === "ADJUSTMENT_OUT") : reasons.length > 0);
	$effect(() => {
		if (reasons.length && !reasons.some((r) => r.type === type)) type = reasons[0].type;
	});

	const product = $derived(stock.find((s) => s.productId === selectedId));
	const current = $derived(liveQty ?? Number(product?.quantity ?? 0));
	const unit = $derived(product ? UNIT_LABEL[product.product.unit] : "");
	const preview = $derived(previewStock(current, quantity, direction));
	const finalType = $derived<NewMovementType>(direction === "set" ? (preview.change > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT") : type);
	const isPurchase = $derived(finalType === "PURCHASE" && direction === "in");
	const productCost = $derived(product && product.product.cost != null ? Number(product.product.cost) : null);
	const canSetCost = $derived((MANAGER_ROLES as string[]).includes(role ?? ""));
	const costChanged = $derived(unitPrice != null && unitPrice !== productCost);
	const priceHint = $derived(
		priceSource === "provider"
			? "Lo último que cobró este proveedor. Cámbialo si subió o bajó."
			: priceSource === "product"
				? "El costo guardado del producto. Cámbialo si el precio cambió."
				: "Lo que te cobraron por cada unidad (opcional).",
	);

	// Al elegir el producto se propone su proveedor habitual; se puede cambiar o dejar sin proveedor.
	$effect(() => {
		if (open) providerId = product?.product.providerId ?? "";
	});

	// Precio sugerido: lo último que cobró ese proveedor por el producto, o su costo guardado.
	$effect(() => {
		if (!open || !isPurchase || !product) return;
		const request = ++costRequest;
		inventoryApi
			.lastCost(product.productId, providerId || undefined)
			.then((r) => {
				if (request !== costRequest) return;
				unitPrice = r.unitPrice;
				priceSource = r.unitPrice == null ? null : r.source;
			})
			.catch(() => {});
	});

	const firstLoad = $derived(current === 0 && product?.product._count?.movements === 0);
	const applies = $derived(appliesNow({ type: finalType, autoApplies, firstLoad }));
	const term = $derived(search.trim().toLowerCase());
	const matches = $derived(
		term ? stock.filter((s) => s.product.name.toLowerCase().includes(term) || s.product.code.toLowerCase().includes(term)).slice(0, 6) : [],
	);
	const allowedDirections = $derived(role === "BILLETERA" ? DIRECTIONS.filter((d) => d.id === "in") : DIRECTIONS);
	// Así BILLETERA nunca queda en "Restar" con un motivo de suma.
	$effect(() => {
		if (!allowedDirections.some((d) => d.id === direction)) direction = "in";
	});
	const quantityLabel = $derived(
		{ in: "¿Cuántas unidades entran?", out: "¿Cuántas unidades salen?", set: "¿Cuántas hay realmente?" }[direction],
	);
	const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!product) return void (error = "Elige un producto");
		if (!allowed) return void (error = "Tu rol no permite este movimiento");
		if (!preview.valid) {
			error = preview.after < 0 ? `Solo hay ${current} ${unit}; no puedes restar más de eso` : "La cantidad no cambia el stock";
			return;
		}
		submitting = true;
		error = null;
		try {
			// Corregir: si se vendió algo mientras se contaba, se muestra el stock real y se pide revisar.
			if (direction === "set") {
				const fresh = (await inventoryApi.getStock()).find((s) => s.productId === product.productId);
				const qty = Number(fresh?.quantity ?? 0);
				if (qty !== current) {
					liveQty = qty;
					error = `El stock cambió mientras contabas: ahora hay ${qty} ${unit}. Revisa y guarda de nuevo.`;
					return;
				}
			}
			const created = await inventoryApi.createMovement({
				product_id: product.productId,
				type: finalType,
				quantity: Math.abs(preview.change),
				unit_price: isPurchase && unitPrice != null ? unitPrice : undefined,
				provider_id: isPurchase && providerId ? providerId : undefined,
				update_cost: isPurchase && canSetCost && costChanged && updateCost ? true : undefined,
				notes: notes.trim() || undefined,
			});
			open = false;
			ondone(
				created.status === "PENDING"
					? `${product.product.name}: ${sign(preview.change)} enviado a aprobación`
					: `${product.product.name}: ${sign(preview.change)}, ahora hay ${preview.after} ${unit}`,
			);
		} catch (err) {
			error = errorMessage(err, "No se pudo registrar");
		} finally {
			submitting = false;
		}
	}
</script>

<Modal bind:open title={product && productId ? product.product.name : "Mover stock"}>
	<form id={formId} onsubmit={submit} class="grid gap-5">
		{#if !mode}
			<div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Qué quieres hacer">
				{#each allowedDirections as d (d.id)}
					<label class="dir {d.id}" class:active={direction === d.id}>
						<input type="radio" bind:group={direction} value={d.id} class="sr-only" />
						<d.icon size={20} aria-hidden="true" />
						<span class="font-semibold">{d.label}</span>
						<span class="text-xs opacity-75">{d.note}</span>
					</label>
				{/each}
			</div>
		{/if}

		{#if !productId}
			<Field label="Producto">
				{#if product}
					<div class="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
						<span class="min-w-0 truncate font-medium">{product.product.name}</span>
						<button type="button" class="text-sm text-fg-muted underline" onclick={() => ((selectedId = ""), (liveQty = null))}>Cambiar</button>
					</div>
				{:else}
					<SearchInput bind:value={search} label="Nombre o código" autofocus />
					{#if matches.length}
						<ul class="mt-1 divide-y divide-border rounded-md border border-border">
							{#each matches as s (s.productId)}
								<li>
									<button type="button" class="flex w-full justify-between gap-3 px-3 py-2 text-left hover:bg-surface-2" onclick={() => ((selectedId = s.productId), (liveQty = null))}>
										<span class="truncate">{s.product.name} <span class="text-fg-muted">· {s.product.code}</span></span>
										<span class="shrink-0 text-fg-muted tabular-nums">Hay {Number(s.quantity)}</span>
									</button>
								</li>
							{/each}
						</ul>
					{:else if term}
						<p class="mt-1 text-sm text-fg-muted">Ningún producto coincide</p>
					{/if}
				{/if}
			</Field>
		{/if}

		{#if direction !== "set"}
			<fieldset class="grid gap-1.5">
				<legend class="mb-1.5 text-sm font-medium">Motivo</legend>
				{#each reasons as r (r.type)}
					<label class="reason" class:active={type === r.type}>
						<input type="radio" bind:group={type} value={r.type} class="mt-1" />
						<span>
							<span class="block font-medium">{r.label}</span>
							<span class="block text-sm text-fg-muted">{r.hint}</span>
						</span>
					</label>
				{/each}
			</fieldset>
		{/if}

		{#if isPurchase && product}
			<Field label="¿Quién trajo la mercancía?" hint="Elige un proveedor registrado o déjalo sin proveedor.">
				<select bind:value={providerId} class="input">
					<option value="">Sin proveedor</option>
					{#each providers as p (p.id)}
						<option value={p.id}>{p.name}</option>
					{/each}
				</select>
			</Field>
		{/if}

		<div class="grid gap-4 sm:grid-cols-2">
			<Field label={quantityLabel}>
				<input bind:value={quantity} type="number" min="0" step="0.01" required class="input text-lg tabular-nums" />
			</Field>
			{#if isPurchase}
				<Field label="Precio de compra por unidad" hint={priceHint}>
					<input bind:value={unitPrice} type="number" min="0" step="any" class="input tabular-nums" />
				</Field>
			{/if}
		</div>

		{#if isPurchase && product && canSetCost && costChanged && unitPrice != null}
			<label class="flex items-start gap-2 text-sm">
				<input type="checkbox" bind:checked={updateCost} class="mt-1" />
				<span>
					Guardar {formatCOP(unitPrice)} como costo del producto
					<span class="block text-fg-muted">Ahora: {productCost == null ? "sin costo" : formatCOP(productCost)}. Así la ganancia se calcula con el precio nuevo.</span>
				</span>
			</label>
		{/if}

		{#if product}
			<div class="preview" class:bad={quantity != null && preview.after < 0} aria-live="polite">
				<span><span class="lbl">Hay</span><b>{current}</b></span>
				<ArrowRight size={16} aria-hidden="true" class="text-fg-muted" />
				<span class:up={preview.change > 0} class:down={preview.change < 0}><span class="lbl">Cambio</span><b>{sign(preview.change)}</b></span>
				<ArrowRight size={16} aria-hidden="true" class="text-fg-muted" />
				<span><span class="lbl">Quedarían</span><span><b>{preview.after}</b> <span class="text-sm text-fg-muted">{unit}</span></span></span>
			</div>
			<p class="flex items-center gap-2 text-sm text-fg-muted">
				{applies ? "Se aplica de inmediato." : "Queda pendiente hasta que un supervisor lo apruebe."}
				<Help title="¿Cuándo se aprueba?">
					Las compras y devoluciones se aplican siempre. Los ajustes, pérdidas y daños los revisa un supervisor, salvo que los haga un
					administrador, sea la primera carga del producto o la empresa haya desactivado las aprobaciones. Todo queda en Auditoría.
				</Help>
			</p>
		{/if}

		<Field label="Nota (opcional)">
			<input bind:value={notes} maxlength="500" placeholder="Ej.: factura 1234, lote vencido" class="input" />
		</Field>
		{#if error}<Notice>{error}</Notice>{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant={direction === "out" || (direction === "set" && preview.change < 0) ? "danger" : "primary"} disabled={submitting || !product || !preview.valid || !allowed}>
			{submitting ? "Guardando…" : direction === "in" ? "Guardar entrada" : direction === "out" ? "Guardar salida" : "Guardar corrección"}
		</Button>
	{/snippet}
</Modal>

<style>
	.dir {
		display: grid;
		justify-items: start;
		gap: 0.125rem;
		padding: 0.75rem;
		border: 1px solid var(--border);
		border-radius: 0.5rem;
		cursor: pointer;
		color: var(--text-muted);
		transition: border-color 150ms, background-color 150ms, color 150ms;
	}
	.dir:has(:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.dir.active {
		color: var(--text);
		border-color: currentColor;
	}
	.dir.in.active {
		color: var(--success);
		background: color-mix(in srgb, var(--success) 8%, transparent);
	}
	.dir.out.active {
		color: var(--danger);
		background: color-mix(in srgb, var(--danger) 8%, transparent);
	}
	.dir.set.active {
		color: var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, transparent);
	}
	.reason {
		display: flex;
		gap: 0.625rem;
		padding: 0.5rem 0.75rem;
		border-radius: 0.375rem;
		cursor: pointer;
	}
	.reason.active {
		background: var(--surface-2);
	}
	.preview {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		font-variant-numeric: tabular-nums;
	}
	.preview > span {
		display: grid;
	}
	.preview b {
		font-size: 1.5rem;
		line-height: 1.2;
	}
	.lbl {
		font-size: 0.75rem;
		color: var(--text-muted);
	}
	.up {
		color: var(--success);
	}
	.down,
	.bad b {
		color: var(--danger);
	}
</style>
