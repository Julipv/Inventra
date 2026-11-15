<script lang="ts">
	import { onMount } from "svelte";
	import { Plus, Search } from "@lucide/svelte";
	import { companiesApi } from "$lib/api";
	import { productsApi, type Product, type ProductUnit, type TaxRate } from "$lib/api/products";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { hasRole, MANAGER_ROLES } from "$lib/components/layout/nav";
	import { formatCOP, TAX_RATE_LABEL, UNIT_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	type Form = { name: string; code: string; unit: ProductUnit; price: number | null; taxRate: TaxRate; category: string };

	const UNITS = Object.keys(UNIT_LABEL) as ProductUnit[];
	const TAX_RATES = Object.keys(TAX_RATE_LABEL).map(Number) as TaxRate[];
	const emptyForm = (): Form => ({ name: "", code: "", unit: "UNIT", price: null, taxRate: 19, category: "" });
	const formId = $props.id();

	let products = $state<Product[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let search = $state("");
	let ivaResponsible = $state(true);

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
			error = err instanceof Error ? err.message : "No se pudieron cargar los productos";
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		companiesApi.receiptHeader().then((company) => (ivaResponsible = company.ivaResponsible), () => {});
	});

	function openForm(product: Product | null) {
		editing = product;
		form = product
			? { name: product.name, code: product.code, unit: product.unit, price: Number(product.price), taxRate: product.taxRate, category: product.category ?? "" }
			: emptyForm();
		formError = null;
		formOpen = true;
	}

	const replace = (updated: Product, previous: Product) =>
		(products = products.map((p) => (p.id === previous.id ? { ...updated, stocks: previous.stocks } : p)));

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (form.price == null || form.price < 0) {
			formError = "Ingresa un precio valido";
			return;
		}
		saving = true;
		formError = null;
		const fields = { name: form.name.trim(), unit: form.unit, price: form.price, taxRate: form.taxRate, category: form.category.trim() };
		try {
			if (editing) {
				replace(await productsApi.update(editing.id, fields), editing);
			} else {
				products = [await productsApi.create({ ...fields, code: form.code.trim() }), ...products];
			}
			formOpen = false;
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo guardar el producto";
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
			actionError = err instanceof Error ? err.message : "No se pudo activar el producto";
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="relative w-full max-w-sm">
			<Search size={18} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
			<input bind:value={search} type="search" placeholder="Buscar por nombre, codigo o categoria" aria-label="Buscar por nombre, codigo o categoria" class="input pl-10" />
		</div>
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
		empty={search ? `Ningun producto coincide con "${search}"` : "Aun no hay productos registrados"}
	>
		{#snippet head()}
			<th>Codigo</th>
			<th>Nombre</th>
			<th>Categoria</th>
			<th class="text-right">Precio</th>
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
		<Field label="Codigo" hint={editing ? "El codigo no se puede cambiar" : undefined}>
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
		<Field label="Categoria (opcional)">
			<input bind:value={form.category} maxlength="80" class="input" />
		</Field>
		<Field label="Precio de venta">
			<input bind:value={form.price} type="number" min="0" step="any" inputmode="numeric" required class="input tabular-nums" />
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
		<strong>{product.name}</strong> dejara de aparecer en el punto de venta. Podras activarlo de nuevo cuando quieras.
	</ConfirmDialog>
{/if}
