<script lang="ts">
	import { onMount } from "svelte";
	import { CloudOff } from "@lucide/svelte";
	import { companiesApi, customersApi, type Customer, type ReceiptHeader } from "$lib/api";
	import { productsApi, type Product } from "$lib/api/products";
	import Button from "$lib/components/ui/Button.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import { hasRole, SALE_ROLES } from "$lib/components/layout/nav";
	import { authStore } from "$lib/stores/auth.store";
	import Cart from "$features/pos/Cart.svelte";
	import Catalog from "$features/pos/Catalog.svelte";
	import Receipt from "$features/pos/Receipt.svelte";
	import Checkout, { type CheckoutResult } from "$features/pos/Checkout.svelte";
	import { addProduct, emptyCart, removeLine, setQty } from "$features/pos/cart";

	let products = $state<Product[]>([]);
	let customers = $state<Customer[]>([]);
	let company = $state<ReceiptHeader | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let cart = $state(emptyCart());
	let selectedId = $state<string | null>(null);
	let checkoutOpen = $state(false);
	let result = $state<CheckoutResult | null>(null);
	let catalog = $state<Catalog>();

	const canSell = $derived(hasRole(SALE_ROLES, $authStore.user?.role));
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

	// El encabezado es opcional: sin el, el comprobante sale igual.
	const loadReceiptHeader = () =>
		companiesApi.receiptHeader().then(
			(header) => (company = header),
			() => {},
		);

	onMount(() => {
		load();
		loadReceiptHeader();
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
			<Receipt {sale} {company} />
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
