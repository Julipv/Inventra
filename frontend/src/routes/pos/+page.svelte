<script lang="ts">
	import Notice from "$lib/components/ui/Notice.svelte";
	import { readCatalog, saveCatalog } from "$features/offline/catalog";
	import { ApiError } from "$lib/api/client";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import { onMount, tick } from "svelte";
	import { CloudOff, FileDown, FileText, MailX, Printer, X } from "@lucide/svelte";
	import { resolve } from "$app/paths";
	import { cashApi, type CashSession } from "$lib/api/cash";
	import { companiesApi, customersApi, type Customer, type ReceiptHeader } from "$lib/api";
	import { productsApi, type Product } from "$lib/api/products";
	import Button from "$lib/components/ui/Button.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import ListState from "$lib/components/ui/ListState.svelte";
	import { ADMIN_ROLES, hasRole, SALE_ROLES } from "$lib/components/layout/nav";
	import { formatTime, errorMessage } from "$lib/format";
	import { configService } from "$lib/services/config";
	import { authStore } from "$lib/stores/auth.store";
	import Cart from "$features/pos/Cart.svelte";
	import Catalog from "$features/pos/Catalog.svelte";
	import Receipt from "$features/pos/Receipt.svelte";
	import ReceiptDialog from "$features/sales/ReceiptDialog.svelte";
	import { receiptPdfBase64, saveReceiptPdf } from "$features/sales/receiptPdf";
	import SavedPdfNotice from "$features/sales/SavedPdfNotice.svelte";
	import SendReceiptEmail from "$features/mail/SendReceiptEmail.svelte";
	import { mailApi } from "$lib/api/mail";
	import type { Sale } from "$lib/api/sales";
	import Checkout, { type CheckoutResult } from "$features/pos/Checkout.svelte";
	import { addProduct, emptyCart, refreshStock, removeLine, setDiscount, setQty } from "$features/pos/cart";
	import { differenceLabel, differenceTone, type ClosedNotice } from "$features/cash/cash";
	import CloseCash from "$features/cash/CloseCash.svelte";
	import OpenCash from "$features/cash/OpenCash.svelte";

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
	let offlineSince = $state<string | null>(null);
	// Producto sin stock según la copia local: se pregunta si está físicamente en la caja.
	let confirmNoStock = $state<Product | null>(null);
	let letterOpen = $state(false);
	const TILE = "w-full flex-col gap-1 rounded-2xl! px-1 py-2 text-sm!";
	let savingPdf = $state(false);
	let pdfPath = $state<string | null>(null);
	let pdfError = $state<string | null>(null);
	// Correo pedido en el cobro: se envía en segundo plano; la venta ya quedó registrada.
	let mailEnabled = $state(false);
	// Aviso de correo apagado: se muestra solo cuando el servidor lo confirma; la X lo oculta en este equipo.
	const MAIL_NOTICE_KEY = "ivystock.mailOffNoticeHidden";
	let mailOffNotice = $state(false);
	function hideMailNotice() {
		mailOffNotice = false;
		localStorage.setItem(MAIL_NOTICE_KEY, "1");
	}
	let mail = $state<{ status: "sending" | "sent" | "failed"; to: string; error?: string } | null>(null);

	async function sendMail(sale: Sale, to: string, saveToCustomer = false) {
		mail = { status: "sending", to };
		try {
			const sent = await mailApi.sendReceipt({ saleId: sale.id, to, saveToCustomer, pdfBase64: receiptPdfBase64(sale, company) });
			// El correo quedó guardado en el cliente: la próxima venta ya lo propone.
			if (sent.savedToCustomer) customers = customers.map((c) => (c.id === sale.customer?.id ? { ...c, email: sent.to } : c));
			if (result?.kind === "sold" && result.sale.id === sale.id) mail = { status: "sent", to };
		} catch (err) {
			if (result?.kind === "sold" && result.sale.id === sale.id)
				mail = { status: "failed", to, error: errorMessage(err, "No se pudo enviar el correo") };
		}
	}

	// Tirilla en PDF directo, sin pasar por la ventana de impresión.
	async function savePdf(sale: Sale) {
		savingPdf = true;
		pdfError = null;
		try {
			pdfPath = (await saveReceiptPdf(sale, company, "ticket")) ?? pdfPath;
		} catch (err) {
			pdfError = errorMessage(err, "No se pudo guardar el PDF");
		} finally {
			savingPdf = false;
		}
	}

	// Solo la Master exige caja: las ventas de una secundaria llegan por sincronización (D9).
	const requiresCash = configService.load().nodeRole === "MASTER";
	let session = $state<CashSession | null>(null);
	let sessionLoading = $state(requiresCash);
	let sessionError = $state<string | null>(null);
	let closeOpen = $state(false);
	let closedNotice = $state<ClosedNotice | null>(null);

	const canSell = $derived(hasRole(SALE_ROLES, $authStore.user?.role));
	const selectedLine = $derived(cart.lines.find((l) => l.productId === selectedId));
	const needsCash = $derived(requiresCash && !session);

	async function load() {
		try {
			[products, customers] = await Promise.all([productsApi.list(), customersApi.list()]);
			saveCatalog(products, customers);
			cart = refreshStock(cart, products);
			offlineSince = null;
			loadError = null;
		} catch (err) {
			// Secundaria sin la Master: se vende con la última copia guardada en esta caja.
			const cached = !requiresCash && err instanceof ApiError && err.status === 0 ? readCatalog() : null;
			if (cached) {
				({ products, customers } = cached);
				offlineSince = cached.savedAt;
				loadError = null;
			} else {
				loadError = errorMessage(err, "No se pudo cargar el catálogo");
			}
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

	async function loadSession() {
		sessionLoading = true;
		sessionError = null;
		try {
			session = await cashApi.current();
		} catch (err) {
			sessionError = errorMessage(err, "No se pudo consultar la caja");
		} finally {
			sessionLoading = false;
		}
	}

	const focusCatalog = () => tick().then(() => catalog?.focus());

	onMount(async () => {
		load();
		loadReceiptHeader();
		mailApi.status().then(
			(s) => {
				mailEnabled = s.enabled;
				mailOffNotice = !s.enabled && localStorage.getItem(MAIL_NOTICE_KEY) !== "1";
			},
			() => {},
		);
		if (requiresCash) await loadSession();
		focusCatalog();
	});

	function opened(next: CashSession) {
		session = next;
		closedNotice = null;
		focusCatalog();
	}

	function closed(result: CashSession | null) {
		session = null;
		const difference = Number(result?.difference ?? 0);
		closedNotice = result
			? { text: `Caja cerrada: ${differenceLabel(difference).toLowerCase()}`, tone: differenceTone(difference) }
			: { text: "Esta caja ya había sido cerrada", tone: "success" };
	}

	// Productos a los que se les pidió más de lo que hay: la línea lo avisa ("Solo hay 12 en inventario").
	let overStock = $state<Record<string, boolean>>({});

	// La caja principal no vende más de lo que hay (el servidor lo rechaza): la cantidad queda en el máximo y se avisa.
	function changeQty(productId: string, qty: number) {
		const line = cart.lines.find((l) => l.productId === productId);
		if (!line) return;
		overStock[productId] = qty > line.stock;
		cart = setQty(cart, productId, qty);
	}

	function add(product: Product) {
		const next = addProduct(cart, product);
		if (next === cart) {
			if (offlineSince) confirmNoStock = product;
			else if (cart.lines.some((l) => l.productId === product.id)) overStock[product.id] = true;
			return false;
		}
		overStock[product.id] = false;
		cart = next;
		selectedId = product.id;
		return true;
	}

	// Permite una unidad más allá del stock conocido; al sincronizar queda como diferencia.
	function addBeyondStock(product: Product) {
		const inCart = cart.lines.find((l) => l.productId === product.id)?.quantity ?? 0;
		const next = addProduct(cart, { ...product, stocks: [{ quantity: inCart + 1, updatedAt: "" }] });
		cart = { ...next, lines: next.lines.map((l) => (l.productId === product.id ? { ...l, stock: inCart + 1 } : l)) };
		selectedId = product.id;
	}

	function remove(productId: string) {
		cart = removeLine(cart, productId);
		delete overStock[productId];
		if (selectedId === productId) selectedId = cart.lines.at(-1)?.productId ?? null;
	}

	function clear() {
		cart = emptyCart();
		overStock = {};
		selectedId = null;
		catalog?.focus();
	}

	function done(outcome: CheckoutResult) {
		result = outcome;
		cart = emptyCart();
		overStock = {};
		selectedId = null;
		if (outcome.kind === "sold" || outcome.kind === "queued") load();
		if (outcome.kind === "sold" && outcome.emailTo) sendMail(outcome.sale, outcome.emailTo, outcome.saveEmail);
	}

	function closeResult() {
		result = null;
		pdfPath = pdfError = null;
		mail = null;
		catalog?.focus();
	}

	// La busqueda vacía no consume +/-: el foco vive ahi entre escaneos.
	const isTyping = (target: EventTarget | null) =>
		target instanceof HTMLElement &&
		target.matches("input, select, textarea") &&
		!(target instanceof HTMLInputElement && target.id === "pos-search" && !target.value);

	function onkeydown(event: KeyboardEvent) {
		if (!canSell || needsCash || checkoutOpen || closeOpen || result) return;
		if (event.key === "F2") {
			event.preventDefault();
			catalog?.focus();
		} else if (event.key === "F4") {
			event.preventDefault();
			if (cart.lines.length > 0) checkoutOpen = true;
		} else if (selectedLine && !isTyping(event.target) && (event.key === "+" || event.key === "-")) {
			event.preventDefault();
			changeQty(selectedLine.productId, selectedLine.quantity + (event.key === "+" ? 1 : -1));
		}
	}
</script>

<svelte:window {onkeydown} />

{#if !canSell}
	<p class="text-fg-muted">Tu rol no tiene permisos para registrar ventas.</p>
{:else}
	<ListState loading={sessionLoading} error={sessionError} onretry={loadSession} empty={false} emptyText="">
		{#if needsCash}
			<OpenCash pendingItems={cart.lines.length} {closedNotice} onopened={opened} />
		{:else}
			<div class="flex h-full min-h-0 flex-col gap-4">
				{#if session}
					<div class="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
						{#if mailOffNotice}
							<div class="mr-auto flex items-center gap-2 rounded-full border border-border bg-surface-2 py-1 pr-1 pl-3 text-fg-muted">
								<MailX size={16} aria-hidden="true" class="shrink-0 text-warning" />
								<span>El correo está desactivado: los comprobantes no se enviarán por correo.</span>
								{#if hasRole(ADMIN_ROLES, $authStore.user?.role)}
									<a href={resolve("/company")} class="font-medium text-accent underline-offset-4 hover:underline">Configurar</a>
								{/if}
								<button
									type="button"
									class="grid size-7 cursor-pointer place-items-center rounded-full hover:bg-surface hover:text-fg"
									aria-label="Ocultar este aviso"
									onclick={hideMailNotice}
								>
									<X size={14} aria-hidden="true" />
								</button>
							</div>
						{/if}
						<p class="text-fg-muted">
							Caja abierta desde
							<span class="font-medium text-fg tabular-nums">{formatTime(session.openedAt)}</span>
						</p>
						<Button variant="secondary" onclick={() => (closeOpen = true)}>Cerrar caja</Button>
					</div>
					<CloseCash bind:open={closeOpen} {session} onclosed={closed} />
				{/if}
				{#if offlineSince}
					<Notice tone="warning">
						Sin conexión con la caja principal: vendiendo con los datos guardados a las {formatTime(offlineSince)}. Las ventas se
						envían solas cuando vuelva la conexión.
					</Notice>
				{/if}
				<div class="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_26rem]">
					<Catalog bind:this={catalog} {products} {loading} error={loadError} onadd={add} offline={!!offlineSince} />
					<Cart
						{cart}
						bind:selectedId
						{overStock}
						onqty={changeQty}
						ondiscount={(id, amount) => (cart = setDiscount(cart, id, amount))}
						onremove={remove}
						onclear={clear}
						oncheckout={() => (checkoutOpen = true)}
					/>
				</div>
			</div>

			<Checkout
				bind:open={checkoutOpen}
				bind:cart
				bind:customers
				ondone={done}
				oncashrequired={() => (session = null)}
				{mailEnabled}
			/>
		{/if}
	</ListState>
{/if}

{#if confirmNoStock}
	{@const product = confirmNoStock}
	<ConfirmDialog
		title="No hay stock según el último dato"
		confirmLabel="Sí, está aquí"
		onconfirm={() => addBeyondStock(product)}
		onclose={() => ((confirmNoStock = null), catalog?.focus())}
	>
		Otra caja pudo haber vendido la última unidad. ¿<b>{product.name}</b> está físicamente aquí? Si lo vendes, quedará marcado para
		revisión cuando vuelva la conexión.
	</ConfirmDialog>
{/if}

{#if result}
	<Modal
		open
		size="sm"
		title={result.kind === "sold" ? "Venta registrada" : "Sin conexión"}
		onclose={closeResult}
	>
		{#if result.kind === "sold"}
			{@const sale = result.sale}
			<div class="grid gap-3">
				<Receipt {sale} {company} />
				<!-- Acciones del comprobante: mismo tamaño, siempre caben en el ancho del diálogo. -->
				<div class="grid auto-cols-fr grid-flow-col gap-2">
					<Button variant="ghost" iconOnly class={TILE} onclick={() => window.print()}>
						<Printer size={20} aria-hidden="true" />
						Imprimir
					</Button>
					<Button variant="ghost" iconOnly class={TILE} disabled={savingPdf} onclick={() => savePdf(sale)}>
						<FileDown size={20} aria-hidden="true" />
						{savingPdf ? "Guardando…" : "PDF"}
					</Button>
					<Button variant="ghost" iconOnly class={TILE} onclick={() => (letterOpen = true)}>
						<FileText size={20} aria-hidden="true" />
						Carta
					</Button>
					<SendReceiptEmail {sale} {company} class={TILE} label="Correo" />
				</div>
				{#if pdfPath}<SavedPdfNotice path={pdfPath} />{/if}
				{#if pdfError}<Notice>{pdfError}</Notice>{/if}
				{#if mail}
					<div
						role="status"
						class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-surface-2 px-4 py-3 text-sm {mail.status === 'failed'
							? 'border-danger'
							: 'border-border'}"
					>
						<p class="min-w-0 [overflow-wrap:anywhere]">
							{#if mail.status === "sending"}
								Enviando el comprobante a <b>{mail.to}</b>…
							{:else if mail.status === "sent"}
								<span class="text-success">Comprobante enviado a <b>{mail.to}</b></span>
							{:else}
								<span class="text-danger">No se envió a <b>{mail.to}</b>: {mail.error}</span>
							{/if}
						</p>
						{#if mail.status === "failed"}
							{@const to = mail.to}
							<Button variant="ghost" onclick={() => sendMail(sale, to)}>Reintentar</Button>
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<p class="flex items-start gap-3 text-warning">
				<CloudOff size={22} class="mt-0.5 shrink-0" aria-hidden="true" />
				Venta guardada sin conexión — se enviará automáticamente
			</p>
			{#if result.emailSkipped}
				<p class="mt-3 text-sm text-fg-muted">El comprobante no se envió por correo porque no hay conexión con la caja principal.</p>
			{/if}
		{/if}
		{#snippet footer()}
			<Button variant="primary" autofocus onclick={closeResult}>Nueva venta</Button>
		{/snippet}
	</Modal>
{/if}

{#if letterOpen && result?.kind === "sold"}
	<ReceiptDialog sale={result.sale} onclose={() => (letterOpen = false)} />
{/if}
