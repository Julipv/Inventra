<script lang="ts">
	import { onMount } from "svelte";
	import { CircleCheck, CloudOff } from "@lucide/svelte";
	import { customersApi, type Customer } from "$lib/api";
	import { productsApi, type Product } from "$lib/api/products";
	import Button from "$lib/components/ui/Button.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import { formatCOP } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";
	import Cart from "$features/pos/Cart.svelte";
	import Catalog from "$features/pos/Catalog.svelte";
	import Checkout, { type CheckoutResult } from "$features/pos/Checkout.svelte";
	import { addProduct, emptyCart, removeLine, setQty } from "$features/pos/cart";

	const SELLER_ROLES = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"];

	let products = $state<Product[]>([]);
	let customers = $state<Customer[]>([]);
	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let cart = $state(emptyCart());
	let selectedId = $state<string | null>(null);
	let checkoutOpen = $state(false);
	let result = $state<CheckoutResult | null>(null);
	let catalog = $state<Catalog>();

	const canSell = $derived(SELLER_ROLES.includes($authStore.user?.role ?? ""));
	const selectedLine = $derived(cart.lines.find((l) => l.productId === selectedId));

	async function load() {
		try {
			[products, customers] = await Promise.all([productsApi.list(), customersApi.list()]);
			loadError = null;
		} catch (err) {
			loadError = err instanceof Error ? err.message : "No se pudo cargar el catalogo";
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		catalog?.focus();
	});

	function add(product: Product) {
		const next = addProduct(cart, product);
		if (next === cart) return false;
		cart = next;
		selectedId = product.id;
		return true;
	}

	function remove(productId: string) {
		cart = removeLine(cart, productId);
		if (selectedId === productId) selectedId = cart.lines.at(-1)?.productId ?? null;
	}

	function clear() {
		cart = emptyCart();
		selectedId = null;
		catalog?.focus();
	}

	function done(outcome: CheckoutResult) {
		result = outcome;
		cart = emptyCart();
		selectedId = null;
		if (outcome.kind === "sold") load();
	}

	function closeResult() {
		result = null;
		catalog?.focus();
	}

	// La busqueda vacia no consume +/-: el foco vive ahi entre escaneos.
	const isTyping = (target: EventTarget | null) =>
		target instanceof HTMLElement &&
		target.matches("input, select, textarea") &&
		!(target instanceof HTMLInputElement && target.id === "pos-search" && !target.value);

	function onkeydown(event: KeyboardEvent) {
		if (!canSell || checkoutOpen || result) return;
		if (event.key === "F2") {
			event.preventDefault();
			catalog?.focus();
		} else if (event.key === "F4") {
			event.preventDefault();
			if (cart.lines.length > 0) checkoutOpen = true;
		} else if (selectedLine && !isTyping(event.target) && (event.key === "+" || event.key === "-")) {
			event.preventDefault();
			cart = setQty(cart, selectedLine.productId, selectedLine.quantity + (event.key === "+" ? 1 : -1));
		}
	}
</script>

<svelte:window {onkeydown} />

{#if !canSell}
	<p class="text-fg-muted">Tu rol no tiene permisos para registrar ventas.</p>
{:else}
	<div class="grid h-full min-h-0 gap-6 lg:grid-cols-[minmax(0,1fr)_26rem]">
		<Catalog bind:this={catalog} {products} {loading} error={loadError} onadd={add} />
		<Cart
			{cart}
			bind:selectedId
			onqty={(id, qty) => (cart = setQty(cart, id, qty))}
			onremove={remove}
			onclear={clear}
			oncheckout={() => (checkoutOpen = true)}
		/>
	</div>

	<Checkout bind:open={checkoutOpen} bind:cart {customers} ondone={done} />
{/if}

{#if result}
	<Modal
		open
		size="sm"
		title={result.kind === "sold" ? "Venta registrada" : "Sin conexion"}
		onclose={closeResult}
	>
		{#if result.kind === "sold"}
			{@const sale = result.sale}
			<div class="grid gap-4">
				<p class="flex items-center gap-2 text-success">
					<CircleCheck size={22} aria-hidden="true" />
					Venta #{sale.id.slice(0, 8)}
				</p>
				<dl class="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2 tabular-nums">
					<dt class="text-fg-muted">Total</dt>
					<dd class="text-right text-3xl font-semibold tracking-tight">{formatCOP(sale.total)}</dd>
					{#if sale.paidAmount != null}
						<dt class="text-fg-muted">Recibido</dt>
						<dd class="text-right text-lg">{formatCOP(sale.paidAmount)}</dd>
					{/if}
					{#if sale.changeAmount != null}
						<dt class="text-fg-muted">Cambio</dt>
						<dd class="text-right text-2xl font-semibold">{formatCOP(sale.changeAmount)}</dd>
					{/if}
				</dl>
			</div>
		{:else}
			<p class="flex items-start gap-3 text-warning">
				<CloudOff size={22} class="mt-0.5 shrink-0" aria-hidden="true" />
				Venta guardada sin conexion — se enviara automaticamente
			</p>
		{/if}
		{#snippet footer()}
			<Button variant="primary" autofocus onclick={closeResult}>Nueva venta</Button>
		{/snippet}
	</Modal>
{/if}
