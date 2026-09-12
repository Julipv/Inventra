<script lang="ts">
	import { onMount } from "svelte";
	import { productsApi, type Product, type ProductInput, type ProductUnit } from "$lib/api/products";
	import { authStore } from "$lib/stores/auth.store";

	let products: Product[] = [];
	let loading = true;
	let error: string | null = null;
	let searchTerm = "";

	let showForm = false;
	let editing: Product | null = null;
	let formData: ProductInput = { name: "", code: "", unit: "UNIT", price: 0, category: "" };
	let formError: string | null = null;
	let submitting = false;

	$: canManage = $authStore.user?.role === "ADMIN" || $authStore.user?.role === "SUPERVISOR";

	const units: ProductUnit[] = ["UNIT", "KG", "BOX", "PACK", "BUNDLE"];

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

	onMount(load);

	$: filtered = products.filter((p) => {
		const term = searchTerm.trim().toLowerCase();
		if (!term) return true;
		return (
			p.name.toLowerCase().includes(term) ||
			p.code.toLowerCase().includes(term) ||
			(p.category || "").toLowerCase().includes(term)
		);
	});

	function openCreate() {
		editing = null;
		formData = { name: "", code: "", unit: "UNIT", price: 0, category: "" };
		formError = null;
		showForm = true;
	}

	function openEdit(p: Product) {
		editing = p;
		formData = {
			name: p.name,
			code: p.code,
			unit: p.unit,
			price: Number(p.price),
			category: p.category || "",
		};
		formError = null;
		showForm = true;
	}

	function closeForm() {
		showForm = false;
		editing = null;
	}

	async function save() {
		formError = null;
		if (formData.name.trim().length < 2) {
			formError = "El nombre debe tener al menos 2 caracteres";
			return;
		}
		if (formData.code.trim().length < 2) {
			formError = "El codigo es obligatorio";
			return;
		}
		if (formData.price < 0) {
			formError = "El precio no puede ser negativo";
			return;
		}

		submitting = true;
		try {
			if (editing) {
				const updated = await productsApi.update(editing.id, formData);
				products = products.map((p) => (p.id === editing!.id ? { ...updated, stocks: editing!.stocks } : p));
			} else {
				const created = await productsApi.create(formData);
				products = [created, ...products];
			}
			closeForm();
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo guardar";
		} finally {
			submitting = false;
		}
	}

	async function deactivate(p: Product) {
		if (!confirm(`Desactivar ${p.name}?`)) return;
		try {
			await productsApi.remove(p.id);
			products = products.map((x) => (x.id === p.id ? { ...x, isActive: false } : x));
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo desactivar";
		}
	}

	async function activate(p: Product) {
		try {
			const updated = await productsApi.update(p.id, { isActive: true });
			products = products.map((x) => (x.id === p.id ? updated : x));
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo activar";
		}
	}

	function formatCurrency(value: number | string) {
		const n = Number(value);
		return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Productos</h1>
			<p>{products.length} productos registrados</p>
		</div>
		<div class="actions">
			<input type="search" placeholder="Buscar..." bind:value={searchTerm} />
			{#if canManage}
				<button class="primary" on:click={openCreate}>+ Nuevo</button>
			{/if}
		</div>
	</header>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else if filtered.length === 0}
		<p class="muted">No hay productos.</p>
	{:else}
		<table>
			<thead>
				<tr>
					<th>Codigo</th>
					<th>Nombre</th>
					<th>Categoria</th>
					<th>Unidad</th>
					<th class="right">Precio</th>
					<th class="right">Stock</th>
				<th>Estado</th>
				{#if canManage}<th></th>{/if}
			</tr>
			</thead>
			<tbody>
				{#each filtered as p (p.id)}
					<tr class:inactive={!p.isActive}>
						<td><code>{p.code}</code></td>
						<td>{p.name}</td>
						<td>{p.category || "—"}</td>
						<td>{p.unit}</td>
						<td class="right">{formatCurrency(p.price)}</td>
						<td class="right">{p.stocks?.[0]?.quantity ?? 0}</td>
						<td>
							<span class="badge" class:active={p.isActive}>{p.isActive ? "Activo" : "Inactivo"}</span>
						</td>
						{#if canManage}
							<td class="row-actions">
								<button on:click={() => openEdit(p)}>Editar</button>
								{#if p.isActive}
									<button class="danger" on:click={() => deactivate(p)}>Desactivar</button>
								{:else}
									<button on:click={() => activate(p)}>Activar</button>
								{/if}
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if showForm}
		<div class="modal-backdrop" on:click|self={closeForm}>
			<div class="modal">
				<h2>{editing ? "Editar producto" : "Nuevo producto"}</h2>

				<form on:submit|preventDefault={save}>
					<div class="row">
						<label>
							<span>Codigo</span>
							<input type="text" bind:value={formData.code} required disabled={!!editing} />
						</label>
						<label>
							<span>Unidad</span>
							<select bind:value={formData.unit}>
								{#each units as u}
									<option value={u}>{u}</option>
								{/each}
							</select>
						</label>
					</div>

					<label>
						<span>Nombre</span>
						<input type="text" bind:value={formData.name} required />
					</label>

					<div class="row">
						<label>
							<span>Categoria</span>
							<input type="text" bind:value={formData.category} />
						</label>
						<label>
							<span>Precio</span>
							<input type="number" step="0.01" min="0" bind:value={formData.price} required />
						</label>
					</div>

					{#if formError}
						<p class="error">{formError}</p>
					{/if}

					<div class="actions">
						<button type="button" class="ghost" on:click={closeForm} disabled={submitting}>Cancelar</button>
						<button type="submit" class="primary" disabled={submitting}>
							{submitting ? "Guardando..." : "Guardar"}
						</button>
					</div>
				</form>
			</div>
		</div>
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
		gap: 14px;
		flex-wrap: wrap;
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.actions {
		display: flex;
		gap: 8px;
	}

	input[type="search"],
	input[type="text"],
	input[type="number"],
	select {
		padding: 9px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	input[type="search"] {
		min-width: 240px;
	}

	button {
		padding: 9px 16px;
		border-radius: 10px;
		font-weight: 600;
		border: none;
		cursor: pointer;
	}

	button.primary {
		background: #22c55e;
		color: white;
	}

	button.ghost {
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
	}

	button.danger {
		background: rgba(239, 68, 68, 0.15);
		color: #fca5a5;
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
		font-weight: 600;
	}

	tr.inactive {
		opacity: 0.5;
	}

	.right {
		text-align: right;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 2px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}

	.badge {
		display: inline-block;
		padding: 3px 9px;
		border-radius: 999px;
		background: rgba(239, 68, 68, 0.15);
		color: #fca5a5;
		font-size: 0.75rem;
	}

	.badge.active {
		background: rgba(34, 197, 94, 0.15);
		color: #86efac;
	}

	.row-actions {
		display: flex;
		gap: 6px;
	}

	.row-actions button {
		padding: 6px 10px;
		font-size: 0.8rem;
		background: rgba(255, 255, 255, 0.05);
		color: #cbd5e1;
		border-radius: 6px;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.55);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.modal {
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 18px;
		padding: 28px;
		width: min(520px, 90vw);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
	}

	.modal h2 {
		margin: 0 0 18px;
	}

	.modal form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 0.85rem;
		color: #94a3b8;
	}

	.modal .actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
		margin-top: 6px;
	}
</style>
