<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { productsApi, type Product } from "$lib/api/products";
	import { customersApi, type Customer } from "$lib/api";
	import { salesApi, type CreateSalePayload, type PaymentMethod, type Sale } from "$lib/api/sales";
	import { authStore } from "$lib/stores/auth.store";

	let products: Product[] = [];
	let customers: Customer[] = [];
	let cart: Array<{ productId: string; name: string; unit: string; unitPrice: number; quantity: number }> = [];
	let searchTerm = "";
	let loading = true;
	let error: string | null = null;
	let submitting = false;
	let lastSale: Sale | null = null;
	let paymentMethod: PaymentMethod = "CASH";
	let paidAmount = 0;
	let customerId: string = "";

	$: if ($authStore.status === "unauthenticated") goto("/login");
	$: canSell = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"].includes($authStore.user?.role || "");
	$: subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
	$: change = Math.max(0, paidAmount - subtotal);

	$: filtered = products
		.filter((p) => p.isActive)
		.filter((p) => {
			const term = searchTerm.trim().toLowerCase();
			if (!term) return true;
			return p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term);
		})
		.slice(0, 30);

	async function load() {
		loading = true;
		try {
			[products, customers] = await Promise.all([productsApi.list(), customersApi.list()]);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cargar el POS";
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function addToCart(p: Product) {
		const existing = cart.find((c) => c.productId === p.id);
		if (existing) {
			existing.quantity += 1;
		} else {
			cart = [
				...cart,
				{
					productId: p.id,
					name: p.name,
					unit: p.unit,
					unitPrice: Number(p.price),
					quantity: 1,
				},
			];
		}
	}

	function removeFromCart(productId: string) {
		cart = cart.filter((c) => c.productId !== productId);
	}

	function changeQty(productId: string, delta: number) {
		cart = cart.map((c) => (c.productId === productId ? { ...c, quantity: Math.max(1, c.quantity + delta) } : c));
	}

	function clearCart() {
		cart = [];
		paidAmount = 0;
		customerId = "";
	}

	function newIdempotencyKey() {
		return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
	}

	async function checkout() {
		error = null;
		if (cart.length === 0) {
			error = "Agrega productos al carrito";
			return;
		}
		if (paidAmount < subtotal) {
			error = "El pago es insuficiente";
			return;
		}

		submitting = true;
		try {
			const payload: CreateSalePayload = {
				idempotency_key: newIdempotencyKey(),
				payment_method: paymentMethod,
				customer_id: customerId || null,
				paid_amount: paidAmount,
				items: cart.map((c) => ({
					productId: c.productId,
					quantity: c.quantity,
					unitPrice: c.unitPrice,
				})),
			};
			const sale = await salesApi.create(payload);
			lastSale = sale;
			clearCart();
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo registrar la venta";
		} finally {
			submitting = false;
		}
	}

	function formatCurrency(value: number) {
		return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
	}

	function closeReceipt() {
		lastSale = null;
	}
</script>

<div class="pos">
	{#if !canSell}
		<p class="muted">Tu rol no tiene permisos para registrar ventas.</p>
	{:else}
		<section class="catalog">
			<header>
				<h2>Catalogo</h2>
				<input type="search" placeholder="Buscar producto..." bind:value={searchTerm} />
			</header>

			{#if loading}
				<p class="muted">Cargando...</p>
			{:else if filtered.length === 0}
				<p class="muted">Sin productos disponibles</p>
			{:else}
				<div class="grid">
					{#each filtered as p (p.id)}
						<button class="product-card" on:click={() => addToCart(p)}>
							<strong>{p.name}</strong>
							<small>{p.code}</small>
							<span class="price">{formatCurrency(Number(p.price))}</span>
						</button>
					{/each}
				</div>
			{/if}
		</section>

		<section class="cart">
			<header>
				<h2>Carrito ({cart.length})</h2>
				{#if cart.length > 0}
					<button class="ghost" on:click={clearCart}>Vaciar</button>
				{/if}
			</header>

			{#if cart.length === 0}
				<p class="muted">Agrega productos del catalogo</p>
			{:else}
				<ul>
					{#each cart as item (item.productId)}
						<li>
							<div class="info">
								<strong>{item.name}</strong>
								<small>{formatCurrency(item.unitPrice)} c/u</small>
							</div>
							<div class="qty">
								<button on:click={() => changeQty(item.productId, -1)}>−</button>
								<span>{item.quantity}</span>
								<button on:click={() => changeQty(item.productId, 1)}>+</button>
							</div>
							<strong class="line">{formatCurrency(item.unitPrice * item.quantity)}</strong>
							<button class="remove" on:click={() => removeFromCart(item.productId)}>×</button>
						</li>
					{/each}
				</ul>

				<div class="totals">
					<div>
						<label>
							<span>Cliente</span>
							<select bind:value={customerId}>
								<option value="">Sin cliente</option>
								{#each customers as c}
									<option value={c.id}>{c.name}</option>
								{/each}
							</select>
						</label>
						<label>
							<span>Metodo de pago</span>
							<select bind:value={paymentMethod}>
								<option value="CASH">Efectivo</option>
								<option value="CARD">Tarjeta</option>
								<option value="TRANSFER">Transferencia</option>
								<option value="MIXED">Mixto</option>
								<option value="OTHER">Otro</option>
							</select>
						</label>
						<label>
							<span>Recibido</span>
							<input type="number" min="0" step="0.01" bind:value={paidAmount} />
						</label>
					</div>

					<div class="total">
						<span>Subtotal</span>
						<strong>{formatCurrency(subtotal)}</strong>
					</div>
					<div class="total">
						<span>Total</span>
						<strong class="big">{formatCurrency(subtotal)}</strong>
					</div>
					<div class="total">
						<span>Cambio</span>
						<strong class="big">{formatCurrency(change)}</strong>
					</div>
				</div>

				{#if error}
					<p class="error">{error}</p>
				{/if}

				<button class="checkout" disabled={submitting} on:click={checkout}>
					{submitting ? "Procesando..." : "COBRAR " + formatCurrency(subtotal)}
				</button>
			{/if}
		</section>
	{/if}

	{#if lastSale}
		<div class="modal-backdrop" on:click|self={closeReceipt}>
			<div class="modal success">
				<div class="check">✓</div>
				<h2>Venta registrada</h2>
				<p class="big">{formatCurrency(Number(lastSale.total))}</p>
				<p class="muted">ID: {lastSale.id.slice(0, 8)}</p>
				{#if lastSale.changeAmount != null && Number(lastSale.changeAmount) > 0}
					<p>Cambio: <strong>{formatCurrency(Number(lastSale.changeAmount))}</strong></p>
				{/if}
				<button class="primary" on:click={closeReceipt}>Nueva venta</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.pos {
		display: grid;
		grid-template-columns: 1fr 420px;
		gap: 18px;
		height: calc(100vh - 110px);
	}

	@media (max-width: 900px) {
		.pos {
			grid-template-columns: 1fr;
		}
	}

	.catalog,
	.cart {
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 14px;
		padding: 16px;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		margin-bottom: 12px;
	}

	header h2 {
		margin: 0;
		font-size: 1.1rem;
	}

	input,
	select {
		padding: 9px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	input[type="search"] {
		flex: 1;
		max-width: 320px;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 10px;
		overflow-y: auto;
		flex: 1;
	}

	.product-card {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 12px;
		background: rgba(255, 255, 255, 0.03);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 10px;
		text-align: left;
		cursor: pointer;
		transition: transform 0.1s, border-color 0.1s;
		color: inherit;
	}

	.product-card:hover {
		transform: translateY(-2px);
		border-color: #22c55e;
	}

	.product-card small {
		color: #64748b;
		font-size: 0.78rem;
	}

	.product-card .price {
		color: #22c55e;
		font-weight: 600;
		margin-top: 6px;
	}

	.cart ul {
		list-style: none;
		padding: 0;
		margin: 0;
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.cart li {
		display: grid;
		grid-template-columns: 1fr auto auto auto;
		gap: 10px;
		align-items: center;
		padding: 10px;
		background: rgba(255, 255, 255, 0.03);
		border-radius: 10px;
	}

	.info {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.info small {
		color: #64748b;
		font-size: 0.78rem;
	}

	.qty {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.qty button {
		width: 24px;
		height: 24px;
		border-radius: 6px;
		background: rgba(255, 255, 255, 0.05);
		color: inherit;
		border: none;
		cursor: pointer;
	}

	.remove {
		background: transparent;
		border: none;
		color: #ef4444;
		cursor: pointer;
		font-size: 1.1rem;
	}

	.totals {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px 0;
		border-top: 1px solid rgba(255, 255, 255, 0.06);
		margin-top: 8px;
	}

	.totals > div:first-child {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.78rem;
		color: #94a3b8;
	}

	.total {
		display: flex;
		justify-content: space-between;
		font-size: 0.95rem;
	}

	.total.big {
		font-size: 1.15rem;
		font-weight: 700;
	}

	.checkout {
		margin-top: 8px;
		padding: 14px;
		background: #22c55e;
		color: white;
		border: none;
		border-radius: 10px;
		font-weight: 700;
		font-size: 1rem;
		cursor: pointer;
	}

	.checkout:disabled {
		opacity: 0.6;
	}

	button.ghost {
		padding: 7px 12px;
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 8px;
		cursor: pointer;
		font-size: 0.85rem;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
		text-align: center;
		margin: 4px 0 0;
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
		padding: 32px;
		text-align: center;
		min-width: 320px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.check {
		width: 70px;
		height: 70px;
		margin: 0 auto;
		border-radius: 50%;
		background: rgba(34, 197, 94, 0.15);
		color: #22c55e;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 2rem;
	}

	.big {
		font-size: 1.8rem;
		font-weight: 700;
		margin: 0;
	}

	button.primary {
		padding: 12px;
		background: #22c55e;
		color: white;
		border: none;
		border-radius: 10px;
		font-weight: 600;
		cursor: pointer;
		margin-top: 8px;
	}
</style>
