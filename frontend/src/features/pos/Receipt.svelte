<script lang="ts">
	import type { ReceiptHeader } from "$lib/api";
	import type { Sale } from "$lib/api/sales";
	import Watermark from "$features/legal/Watermark.svelte";
	import { formatCOP, formatDateTime, taxBreakdown, TAX_RATE_LABEL } from "$lib/format";

	let { sale, company }: { sale: Sale; company: ReceiptHeader | null } = $props();

	const items = $derived(sale.items ?? []);
	const taxes = $derived(taxBreakdown(items));
</script>

<article class="grid gap-4 text-sm tabular-nums">
	{#if company}
		<header class="grid gap-0.5 text-center">
			<h3 class="text-base font-semibold">{company.name}</h3>
			{#if company.nit}<p class="text-fg-muted">NIT {company.nit}</p>{/if}
			{#if company.address}<p class="text-fg-muted">{company.address}</p>{/if}
			{#if company.phone}<p class="text-fg-muted">Tel. {company.phone}</p>{/if}
		</header>
	{/if}

	<p class="flex justify-between gap-4 text-fg-muted">
		<span>Venta #{sale.id.slice(0, 8)}</span>
		<span>{formatDateTime(sale.createdAt)}</span>
	</p>

	<ul class="grid gap-1.5 border-y border-border py-3">
		{#each items as item (item.id)}
			<li class="flex justify-between gap-4">
				<span class="min-w-0">
					{item.product?.name ?? "Producto"}
					<span class="text-fg-muted">× {Number(item.quantity)}</span>
				</span>
				<span>{formatCOP(item.lineTotal)}</span>
			</li>
		{/each}
	</ul>

	<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
		{#if company?.ivaResponsible === false}
			<dt class="col-span-2 text-fg-muted">No responsable de IVA</dt>
		{:else}
			<dt class="text-fg-muted">Base</dt>
			<dd class="text-right">{formatCOP(sale.subtotal)}</dd>
			{#each taxes as { rate, tax } (rate)}
				<dt class="text-fg-muted">{rate === 0 ? "" : "IVA "}{TAX_RATE_LABEL[rate]}</dt>
				<dd class="text-right">{formatCOP(tax)}</dd>
			{/each}
		{/if}
		<dt class="pt-1 text-base font-semibold">Total</dt>
		<dd class="pt-1 text-right text-2xl font-semibold tracking-tight">{formatCOP(sale.total)}</dd>
		{#if sale.paidAmount != null}
			<dt class="text-fg-muted">Recibido</dt>
			<dd class="text-right">{formatCOP(sale.paidAmount)}</dd>
		{/if}
		{#if sale.changeAmount != null}
			<dt class="text-fg-muted">Cambio</dt>
			<dd class="text-right text-lg font-semibold">{formatCOP(sale.changeAmount)}</dd>
		{/if}
	</dl>

	<footer class="grid gap-1 text-center">
		<p class="text-xs text-fg-muted">Comprobante de venta — no es factura electrónica</p>
		<Watermark />
	</footer>
</article>
