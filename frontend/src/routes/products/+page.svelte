<script lang="ts">
	import SearchInput from "$lib/components/ui/SearchInput.svelte";
	import { onMount } from "svelte";
	import { Plus } from "@lucide/svelte";
	import { companiesApi, providersApi, type Provider } from "$lib/api";
	import { productsApi, type Product, type ProductUnit, type TaxRate } from "$lib/api/products";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { hasRole, MANAGER_ROLES } from "$lib/components/layout/nav";
	import { formatCOP, TAX_RATE_LABEL, UNIT_LABEL, errorMessage } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	type Form = {
		name: string;
		code: string;
		unit: ProductUnit;
		price: number | null;
		taxRate: TaxRate;
		category: string;
		cost: number | null;
		minStock: number | null;
		providerId: string;
	};

	const UNITS = Object.keys(UNIT_LABEL) as ProductUnit[];
	const TAX_RATES = Object.keys(TAX_RATE_LABEL).map(Number) as TaxRate[];
	const emptyForm = (): Form => ({
		name: "",
		code: "",
		unit: "UNIT",
		price: null,
		taxRate: 19,
		category: "",
		cost: null,
		minStock: null,
		providerId: "",
	});
	const num = (value: string | number | null | undefined) => (value == null || value === "" ? null : Number(value));
	// Margen sobre el precio sin IVA, que es lo que de verdad queda.
	const margin = (product: Product) => {
		const cost = num(product.cost);
		const price = Number(product.price);
		if (cost == null || price <= 0) return null;
		const base = ivaResponsible ? price / (1 + product.taxRate / 100) : price;
		return Math.round(((base - cost) / base) * 100);
	};
	const formId = $props.id();

	let products = $state<Product[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let search = $state("");
	let ivaResponsible = $state(true);
	let providers = $state<Provider[]>([]);

	let formOpen = $state(false);
	let editing = $state<Product | null>(null);
	let form = $state<Form>(emptyForm());
	let formError = $state<string | null>(null);
	let saving = $state(false);
	let deactivating = $state<Product | null>(null);

	const canManage = $derived(hasRole(MANAGER_ROLES, $authStore.user?.role));
	const filtered = $derived.by(() => {
		const term = search.trim().toLowerCase();
		if (!term) return products;
		return products.filter((p) =>
			[p.name, p.code, p.category ?? ""].some((field) => field.toLowerCase().includes(term)),
		);
	});

	async function load() {
		loading = true;
		error = null;
		try {
			products = await productsApi.list(true);
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar los productos");
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		companiesApi.ivaResponsible().then((value) => (ivaResponsible = value));
		providersApi.list().then(
			(list) => (providers = list),
			() => {},
		);
	});

	function openForm(product: Product | null) {
		editing = product;
		form = product
			? {
					name: product.name,
					code: product.code,
					unit: product.unit,
					price: Number(product.price),
					taxRate: product.taxRate,
					category: product.category ?? "",
					cost: num(product.cost),
					minStock: num(product.minStock),
					providerId: product.providerId ?? "",
				}
			: emptyForm();
		formError = null;
		formOpen = true;
	}

	const replace = (updated: Product, previous: Product) =>
		(products = products.map((p) => (p.id === previous.id ? { ...updated, stocks: previous.stocks } : p)));

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (form.price == null || form.price < 0) {
			formError = "Ingresa un precio válido";
			return;
		}
		saving = true;
		formError = null;
		const fields = {
			name: form.name.trim(),
			unit: form.unit,
			price: form.price,
			taxRate: form.taxRate,
			category: form.category.trim(),
			cost: form.cost ?? null,
			minStock: form.minStock ?? null,
			providerId: form.providerId || null,
		};
		try {
			if (editing) {
				replace(await productsApi.update(editing.id, fields), editing);
			} else {
				products = [await productsApi.create({ ...fields, code: form.code.trim() }), ...products];
			}
			formOpen = false;
		} catch (err) {
			formError = errorMessage(err, "No se pudo guardar el producto");
		} finally {
			saving = false;
		}
	}

	async function deactivate(product: Product) {
		await productsApi.remove(product.id);
		products = products.map((p) => (p.id === product.id ? { ...p, isActive: false } : p));
	}

	async function activate(product: Product) {
		actionError = null;
		try {
			replace(await productsApi.update(product.id, { isActive: true }), product);
		} catch (err) {
			actionError = errorMessage(err, "No se pudo activar el producto");
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<SearchInput bind:value={search} label="Buscar por nombre, código o categoría" class="w-full max-w-sm" />
		<div class="flex items-center gap-4">
			<p class="text-sm text-fg-muted tabular-nums">
				{filtered.length} de {products.length} productos
			</p>
			{#if canManage}
				<Button variant="primary" onclick={() => openForm(null)}>
					<Plus size={18} aria-hidden="true" />
					Nuevo producto
				</Button>
			{/if}
		</div>
	</div>

	{#if actionError}
		<Notice>{actionError}</Notice>
	{/if}

	<Table
		label="Productos"
		rows={filtered.length}
		{loading}
		{error}
		onretry={load}
		empty={search ? `Ningún producto coincide con "${search}"` : "Aún no hay productos registrados"}
	>
		{#snippet head()}
			<th>Código</th>
			<th>Nombre</th>
			<th>Categoría</th>
			<th class="text-right">Precio</th>
			{#if canManage}<th class="text-right">Margen</th>{/if}
			<th class="text-right">Existencias</th>
			{#if ivaResponsible}<th class="text-right">IVA</th>{/if}
			<th>Estado</th>
			{#if canManage}<th><span class="sr-only">Acciones</span></th>{/if}
		{/snippet}
		{#each filtered as product (product.id)}
			<tr class={product.isActive ? "" : "text-fg-muted"}>
				<td class="text-sm text-fg-muted">{product.code}</td>
				<td class="font-medium">{product.name}</td>
				<td>{product.category || "—"}</td>
				<td class="text-right">{formatCOP(product.price)}</td>
				{#if canManage}
					{@const m = margin(product)}
					<td class="text-right whitespace-nowrap {m != null && m < 0 ? 'text-danger' : ''}" title="Ganancia sobre el precio sin IVA">
						{m == null ? "—" : `${m} %`}
					</td>
				{/if}
				<td class="text-right whitespace-nowrap">{product.stocks?.[0]?.quantity ?? 0} {UNIT_LABEL[product.unit]}</td>
				{#if ivaResponsible}<td class="text-right whitespace-nowrap">{TAX_RATE_LABEL[product.taxRate]}</td>{/if}
				<td>
					<Badge tone={product.isActive ? "success" : "neutral"}>{product.isActive ? "Activo" : "Inactivo"}</Badge>
				</td>
				{#if canManage}
					<td class="py-1.5 text-right whitespace-nowrap">
						<Button variant="ghost" onclick={() => openForm(product)}>Editar</Button>
						{#if product.isActive}
							<Button variant="ghost" onclick={() => (deactivating = product)}>Desactivar</Button>
						{:else}
							<Button variant="ghost" onclick={() => activate(product)}>Activar</Button>
						{/if}
					</td>
				{/if}
			</tr>
		{/each}
	</Table>
</div>

<Modal bind:open={formOpen} title={editing ? "Editar producto" : "Nuevo producto"}>
	<form id={formId} onsubmit={save} class="grid gap-4 sm:grid-cols-2">
		<Field label="Código" hint={editing ? "El código no se puede cambiar" : undefined}>
			<input bind:value={form.code} required minlength="2" maxlength="40" disabled={!!editing} class="input" />
		</Field>
		<Field label="Unidad">
			<select bind:value={form.unit} class="input">
				{#each UNITS as unit (unit)}
					<option value={unit}>{UNIT_LABEL[unit]}</option>
				{/each}
			</select>
		</Field>
		<Field label="Nombre" class="sm:col-span-2">
			<input bind:value={form.name} required minlength="2" class="input" />
		</Field>
		<Field label="Categoría (opcional)">
			<input bind:value={form.category} maxlength="80" class="input" />
		</Field>
		<Field label="Precio de venta">
			<input bind:value={form.price} type="number" min="0" step="any" inputmode="numeric" required class="input tabular-nums" />
		</Field>
		<Field label="Costo de compra (opcional)" hint="Por unidad, sin IVA. Sirve para ver la ganancia.">
			<input bind:value={form.cost} type="number" min="0" step="any" inputmode="numeric" class="input tabular-nums" />
		</Field>
		<Field label="Stock mínimo (opcional)" hint="Avisa en Inicio cuando quede esto o menos">
			<input bind:value={form.minStock} type="number" min="0" step="any" inputmode="numeric" class="input tabular-nums" />
		</Field>
		<Field label="Proveedor (opcional)">
			<select bind:value={form.providerId} class="input">
				<option value="">Sin proveedor</option>
				{#each providers as provider (provider.id)}
					<option value={provider.id}>{provider.name}</option>
				{/each}
			</select>
		</Field>
		{#if ivaResponsible}
			<Field label="IVA">
				<select bind:value={form.taxRate} class="input">
					{#each TAX_RATES as rate (rate)}
						<option value={rate}>{TAX_RATE_LABEL[rate]}</option>
					{/each}
				</select>
			</Field>
		{/if}
		{#if formError}
			<div class="sm:col-span-2"><Notice>{formError}</Notice></div>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (formOpen = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="primary" disabled={saving}>
			{saving ? "Guardando…" : "Guardar"}
		</Button>
	{/snippet}
</Modal>

{#if deactivating}
	{@const product = deactivating}
	<ConfirmDialog
		title="Desactivar producto"
		confirmLabel="Desactivar"
		onconfirm={() => deactivate(product)}
		onclose={() => (deactivating = null)}
	>
		<strong>{product.name}</strong> dejará de aparecer en el punto de venta. Podrás activarlo de nuevo cuando quieras.
	</ConfirmDialog>
{/if}
