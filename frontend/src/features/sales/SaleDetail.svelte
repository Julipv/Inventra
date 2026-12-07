<script lang="ts">
	import { onMount } from "svelte";
	import { salesApi, type SaleDetail, type SaleReturn } from "$lib/api/sales";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { hasRole, MANAGER_ROLES } from "$lib/components/layout/nav";
	import { formatCOP, formatDateTime, PAYMENT_LABEL, saleNumber, STATUS_BADGE, TAX_RATE_LABEL, errorMessage } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";
	import { FileText } from "@lucide/svelte";
	import ReceiptDialog from "./ReceiptDialog.svelte";
	import ReturnForm from "./ReturnForm.svelte";
	import { actionError, remaining, saleStatus } from "./sales";

	let { id, onchange, onclose }: { id: string; onchange: (sale: SaleDetail) => void; onclose: () => void } = $props();

	let open = $state(true);
	let sale = $state<SaleDetail | null>(null);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let voiding = $state(false);
	let returning = $state(false);
	let printing = $state(false);

	const canManage = $derived(hasRole(MANAGER_ROLES, $authStore.user?.role));
	const completed = $derived(sale?.status === "COMPLETED");
	const canVoid = $derived(canManage && completed && sale?._count.returns === 0);
	const canReturn = $derived(canManage && completed && !!sale?.items.some((item) => remaining(item) > 0));
	const returnedTotal = $derived(sale?.returns.reduce((sum, r) => sum + Number(r.total), 0) ?? 0);

	function show(detail: SaleDetail) {
		sale = detail;
		onchange(detail);
	}

	async function load() {
		try {
			show(await salesApi.get(id));
		} catch (err) {
			error = errorMessage(err, "No se pudo cargar la venta");
		}
	}

	onMount(load);

	async function voidSale(reason: string) {
		try {
			show(await salesApi.void(id, reason));
		} catch (err) {
			load();
			throw new Error(actionError(err, "No se pudo anular la venta"), { cause: err });
		}
		notice = "Venta anulada: los productos volvieron al inventario";
	}

	function returned({ total, refundMethod }: SaleReturn) {
		notice = `Devolución registrada: ${formatCOP(total)} reintegrados en ${PAYMENT_LABEL[refundMethod].toLowerCase()}`;
		load();
	}

	const nameOf = (saleItemId: string) => sale?.items.find((item) => item.id === saleItemId)?.product?.name ?? "Producto";
</script>

<Modal bind:open title={sale ? `Venta ${saleNumber(sale)}` : "Venta"} size="lg" {onclose}>
	{#if sale}
		{@const status = STATUS_BADGE[saleStatus(sale)]}
		<div class="grid gap-6">
			<dl class="grid gap-x-6 gap-y-3 sm:grid-cols-3">
				<div>
					<dt class="text-sm text-fg-muted">Fecha</dt>
					<dd>{formatDateTime(sale.createdAt)}</dd>
				</div>
				<div>
					<dt class="text-sm text-fg-muted">Cajero</dt>
					<dd>{sale.createdBy?.name ?? "—"}</dd>
				</div>
				<div>
					<dt class="text-sm text-fg-muted">Cliente</dt>
					<dd>
						{sale.customer?.name ?? "Mostrador"}
						{#if sale.customer?.idNumber}<span class="text-sm text-fg-muted"> · {sale.customer.idNumber}</span>{/if}
					</dd>
				</div>
				<div>
					<dt class="text-sm text-fg-muted">Pago</dt>
					<dd>{PAYMENT_LABEL[sale.paymentMethod]}</dd>
				</div>
				<div>
					<dt class="text-sm text-fg-muted">Estado</dt>
					<dd><Badge tone={status.tone}>{status.label}</Badge></dd>
				</div>
			</dl>

			{#if notice}
				<Notice tone="success">{notice}</Notice>
			{/if}

			{#if sale.voidedAt}
				<div class="grid gap-1 rounded-lg border border-border bg-surface-2 px-4 py-3">
					<p class="font-medium">Anulada por {sale.voidedBy?.name ?? "—"} · {formatDateTime(sale.voidedAt)}</p>
					<p class="text-fg-muted">{sale.voidReason}</p>
				</div>
			{/if}

			<Table label="Productos vendidos" rows={sale.items.length} empty="La venta no tiene productos">
				{#snippet head()}
					<th>Producto</th>
					<th class="text-right">Cantidad</th>
					<th class="text-right">Devuelto</th>
					<th class="text-right">Precio</th>
					<th>IVA</th>
					<th class="text-right">Total</th>
				{/snippet}
				{#each sale.items as item (item.id)}
					<tr>
						<td>
							<span class="block font-medium">{item.product?.name ?? "Producto"}</span>
							<span class="text-sm text-fg-muted">{item.product?.code}</span>
						</td>
						<td class="text-right tabular-nums">{Number(item.quantity)}</td>
						<td class="text-right tabular-nums {item.returnedQuantity > 0 ? 'font-medium text-warning' : 'text-fg-muted'}">
							{item.returnedQuantity > 0 ? item.returnedQuantity : "—"}
						</td>
						<td class="text-right whitespace-nowrap tabular-nums">{formatCOP(item.unitPrice)}</td>
						<td class="whitespace-nowrap text-fg-muted">{TAX_RATE_LABEL[item.taxRate]}</td>
						<td class="text-right font-medium whitespace-nowrap tabular-nums">{formatCOP(item.lineTotal)}</td>
					</tr>
				{/each}
			</Table>

			<dl class="ml-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 tabular-nums">
				<dt class="text-fg-muted">Subtotal</dt>
				<dd class="text-right">{formatCOP(sale.subtotal)}</dd>
				<dt class="text-fg-muted">IVA</dt>
				<dd class="text-right">{formatCOP(sale.taxTotal)}</dd>
				<dt class="font-semibold">Total</dt>
				<dd class="text-right font-semibold">{formatCOP(sale.total)}</dd>
				{#if returnedTotal > 0}
					<dt class="text-warning">Reintegrado</dt>
					<dd class="text-right text-warning">−{formatCOP(returnedTotal)}</dd>
				{/if}
			</dl>

			{#if sale.returns.length}
				<section class="grid gap-3">
					<h3 class="font-semibold">Devoluciones</h3>
					<ol class="grid gap-3">
						{#each sale.returns as saleReturn (saleReturn.id)}
							<li class="grid gap-1 rounded-lg border border-border px-4 py-3">
								<div class="flex flex-wrap items-baseline justify-between gap-x-4">
									<span class="font-medium">
										{formatDateTime(saleReturn.createdAt)} · {saleReturn.createdBy.name}
									</span>
									<span class="font-semibold tabular-nums">
										{formatCOP(saleReturn.total)}
										<span class="font-normal text-fg-muted">en {PAYMENT_LABEL[saleReturn.refundMethod].toLowerCase()}</span>
									</span>
								</div>
								<p class="text-sm text-fg-muted">
									{saleReturn.items.map((line) => `${Number(line.quantity)} × ${nameOf(line.saleItemId)}`).join(", ")}
								</p>
								{#if saleReturn.reason}
									<p class="text-sm">{saleReturn.reason}</p>
								{/if}
							</li>
						{/each}
					</ol>
				</section>
			{/if}
		</div>
	{:else if error}
		<Notice>{error}</Notice>
	{:else}
		<p role="status" class="py-8 text-center text-fg-muted">Cargando…</p>
	{/if}
	{#snippet footer()}
		{#if sale}
			<Button class={canVoid ? "" : "mr-auto"} onclick={() => (printing = true)}>
				<FileText size={18} aria-hidden="true" />
				Imprimir / PDF
			</Button>
		{/if}
		{#if canVoid || canReturn}
			{#if canVoid}
				<Button variant="danger" class="mr-auto" onclick={() => (voiding = true)}>Anular venta</Button>
			{/if}
			{#if canReturn}
				<Button variant="primary" onclick={() => (returning = true)}>Devolver productos</Button>
			{/if}
		{:else}
			<Button variant="ghost" onclick={() => (open = false)}>Cerrar</Button>
		{/if}
	{/snippet}
</Modal>

{#if voiding && sale}
	<ConfirmDialog
		title="Anular venta"
		confirmLabel="Anular venta"
		reasonLabel="Motivo de la anulación"
		onconfirm={voidSale}
		onclose={() => (voiding = false)}
	>
		Se anula la venta de {formatCOP(sale.total)} y todos sus productos vuelven al inventario. No se puede deshacer.
	</ConfirmDialog>
{/if}

{#if returning && sale}
	<ReturnForm {sale} onreturned={returned} onfailed={load} onclose={() => (returning = false)} />
{/if}

{#if printing && sale}
	<ReceiptDialog {sale} onclose={() => (printing = false)} />
{/if}
