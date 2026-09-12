<script lang="ts">
	import { onMount } from "svelte";
	import { inventoryApi, type Movement, type MovementType, type StockItem } from "$lib/api/inventory";
	import { productsApi, type Product } from "$lib/api/products";
	import { authStore } from "$lib/stores/auth.store";

	let tab: "stock" | "movements" | "pending" = "stock";
	let stock: StockItem[] = [];
	let movements: Movement[] = [];
	let pending: Movement[] = [];
	let loading = false;
	let error: string | null = null;

	let products: Product[] = [];
	let showForm = false;
	let formData: { product_id: string; type: MovementType; quantity: number; unit_price: number; notes: string } = {
		product_id: "",
		type: "PURCHASE",
		quantity: 1,
		unit_price: 0,
		notes: "",
	};
	let formError: string | null = null;
	let submitting = false;

	$: canReview = $authStore.user?.role === "ADMIN" || $authStore.user?.role === "SUPERVISOR";

	const movementTypes: MovementType[] = ["PURCHASE", "SALE", "LOSS", "DAMAGE", "RETURN", "ADJUSTMENT"];

	async function load() {
		loading = true;
		error = null;
		try {
			[stock, products] = await Promise.all([inventoryApi.getStock(), productsApi.list(true)]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cargar el inventario";
		} finally {
			loading = false;
		}
	}

	async function loadMovements() {
		try {
			movements = await Promise.resolve([] as Movement[]);
			// El backend no expone /inventory/movements (todos) por ahora; usamos pending + reporte reciente.
		} catch {
			// noop
		}
	}

	async function loadPending() {
		try {
			pending = await inventoryApi.pendingMovements();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar los pendientes";
		}
	}

	onMount(load);

	$: if (tab === "pending") loadPending();

	function openMovement() {
		formData = { product_id: products[0]?.id || "", type: "PURCHASE", quantity: 1, unit_price: 0, notes: "" };
		formError = null;
		showForm = true;
	}

	async function submitMovement() {
		formError = null;
		if (!formData.product_id) {
			formError = "Selecciona un producto";
			return;
		}
		if (formData.quantity <= 0) {
			formError = "Cantidad debe ser mayor a cero";
			return;
		}

		submitting = true;
		try {
			await inventoryApi.createMovement({
				product_id: formData.product_id,
				type: formData.type,
				quantity: formData.quantity,
				unit_price: formData.unit_price || undefined,
				notes: formData.notes || undefined,
			});
			showForm = false;
			await load();
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo registrar";
		} finally {
			submitting = false;
		}
	}

	async function approve(m: Movement) {
		try {
			await inventoryApi.approveMovement(m.id);
			pending = pending.filter((x) => x.id !== m.id);
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo aprobar";
		}
	}

	async function reject(m: Movement) {
		try {
			await inventoryApi.rejectMovement(m.id);
			pending = pending.filter((x) => x.id !== m.id);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo rechazar";
		}
	}

	function formatDate(value: string | null) {
		if (!value) return "—";
		return new Date(value).toLocaleString("es-CO");
	}

	function findProductName(productId: string) {
		return products.find((p) => p.id === productId)?.name || productId.slice(0, 8);
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Inventario</h1>
			<p>Gestiona existencias y movimientos</p>
		</div>
		<button class="primary" on:click={openMovement}>+ Movimiento</button>
	</header>

	<nav class="tabs">
		<button class:active={tab === "stock"} on:click={() => (tab = "stock")}>Stock</button>
		<button class:active={tab === "pending"} on:click={() => (tab = "pending")}>Pendientes {pending.length > 0 ? `(${pending.length})` : ""}</button>
	</nav>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else if tab === "stock"}
		<table>
			<thead>
				<tr>
					<th>Codigo</th>
					<th>Producto</th>
					<th>Unidad</th>
					<th class="right">Cantidad</th>
				</tr>
			</thead>
			<tbody>
				{#each stock as s}
					<tr>
						<td><code>{s.product.code}</code></td>
						<td>{s.product.name}</td>
						<td>{s.product.unit}</td>
						<td class="right" class:critical={Number(s.quantity) <= 0}>{s.quantity}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else if tab === "pending"}
		{#if pending.length === 0}
			<p class="muted">No hay movimientos pendientes.</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>Fecha</th>
						<th>Tipo</th>
						<th>Producto</th>
						<th class="right">Cantidad</th>
					<th>Notas</th>
					{#if canReview}<th></th>{/if}
				</tr>
				</thead>
				<tbody>
					{#each pending as m}
						<tr>
							<td>{formatDate(m.createdAt)}</td>
							<td><span class="badge">{m.type}</span></td>
							<td>{m.product?.name || findProductName(m.productId)}</td>
							<td class="right">{m.quantity}</td>
							<td>{m.notes || "—"}</td>
							{#if canReview}
								<td class="row-actions">
									<button class="primary" on:click={() => approve(m)}>Aprobar</button>
									<button class="danger" on:click={() => reject(m)}>Rechazar</button>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	{/if}

	{#if showForm}
		<div class="modal-backdrop" on:click|self={() => (showForm = false)}>
			<div class="modal">
				<h2>Nuevo movimiento</h2>
				<form on:submit|preventDefault={submitMovement}>
					<label>
						<span>Producto</span>
						<select bind:value={formData.product_id} required>
							<option value="" disabled>Selecciona...</option>
							{#each products as p}
								<option value={p.id}>{p.name} ({p.code})</option>
							{/each}
						</select>
					</label>

					<div class="row">
						<label>
							<span>Tipo</span>
							<select bind:value={formData.type}>
								{#each movementTypes as t}
									<option value={t}>{t}</option>
								{/each}
							</select>
						</label>
						<label>
							<span>Cantidad</span>
							<input type="number" min="0.01" step="0.01" bind:value={formData.quantity} required />
						</label>
					</div>

					<div class="row">
						<label>
							<span>Precio unitario</span>
							<input type="number" min="0" step="0.01" bind:value={formData.unit_price} />
						</label>
						<label>
							<span>Notas</span>
							<input type="text" bind:value={formData.notes} />
						</label>
					</div>

					{#if formError}
						<p class="error">{formError}</p>
					{/if}

					<div class="actions">
						<button type="button" class="ghost" on:click={() => (showForm = false)}>Cancelar</button>
						<button type="submit" class="primary" disabled={submitting}>
							{submitting ? "Guardando..." : "Registrar"}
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
		gap: 14px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 12px;
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.tabs {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.06);
	}

	.tabs button {
		padding: 10px 18px;
		background: transparent;
		color: #94a3b8;
		border: none;
		border-bottom: 2px solid transparent;
		cursor: pointer;
		font-weight: 500;
	}

	.tabs button.active {
		color: #22c55e;
		border-bottom-color: #22c55e;
	}

	button.primary {
		padding: 9px 16px;
		background: #22c55e;
		color: white;
		border-radius: 10px;
		font-weight: 600;
		border: none;
	}

	button.ghost {
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
		padding: 9px 16px;
		border-radius: 10px;
	}

	button.danger {
		background: rgba(239, 68, 68, 0.15);
		color: #fca5a5;
		padding: 6px 10px;
		border-radius: 6px;
		font-size: 0.85rem;
		border: none;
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
		padding: 3px 8px;
		background: rgba(34, 197, 94, 0.15);
		color: #86efac;
		border-radius: 999px;
		font-size: 0.75rem;
	}

	.critical {
		color: #ef4444;
		font-weight: 600;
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
		padding: 26px;
		width: min(520px, 92vw);
	}

	.modal h2 {
		margin: 0 0 16px;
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

	select,
	input {
		padding: 10px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}

	.row-actions {
		display: flex;
		gap: 6px;
	}
</style>
