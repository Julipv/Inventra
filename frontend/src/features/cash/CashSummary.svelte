<script lang="ts">
	import type { CashSummary } from "$lib/api/cash";
	import type { PaymentMethod } from "$lib/api/sales";
	import Badge from "$lib/components/ui/Badge.svelte";
	import { formatCOP, formatDateTime, PAYMENT_LABEL } from "$lib/format";
	import { differenceLabel, differenceTone } from "./cash";

	let { summary }: { summary: CashSummary } = $props();

	const session = $derived(summary.session);
	const methods = $derived(
		(Object.entries(summary.byMethod) as Array<[PaymentMethod, { count: number; total: number }]>).filter(
			([, { count }]) => count > 0,
		),
	);
</script>

<div class="grid gap-5 tabular-nums">
	<p class="text-sm text-fg-muted">
		Abierta {formatDateTime(session.openedAt)}
		{#if session.closedAt}· Cerrada {formatDateTime(session.closedAt)}{/if}
	</p>

	<section aria-label="Ventas" class="grid gap-1.5">
		<h3 class="flex justify-between gap-4 font-semibold">
			<span>Ventas <span class="font-normal text-fg-muted">({summary.salesCount})</span></span>
			<span>{formatCOP(summary.salesTotal)}</span>
		</h3>
		<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
			{#each methods as [method, { count, total }] (method)}
				<dt class="text-fg-muted">{PAYMENT_LABEL[method]} <span class="text-xs">× {count}</span></dt>
				<dd class="text-right">{formatCOP(total)}</dd>
			{:else}
				<dt class="col-span-2 text-fg-muted">Sin ventas en esta caja</dt>
			{/each}
			<dt class="text-fg-muted">IVA incluido</dt>
			<dd class="text-right">{formatCOP(summary.taxTotal)}</dd>
			<dt class="text-fg-muted">Devoluciones por otros medios</dt>
			<dd class="text-right">{formatCOP(summary.refundsOther)}</dd>
			{#if summary.creditPaymentsOther}
				<dt class="text-fg-muted">Abonos de clientes por otros medios</dt>
				<dd class="text-right">{formatCOP(summary.creditPaymentsOther)}</dd>
			{/if}
		</dl>
	</section>

	<section aria-label="Efectivo en caja" class="grid gap-1.5 border-t border-border pt-4">
		<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
			<dt class="text-fg-muted">Base de apertura</dt>
			<dd class="text-right">{formatCOP(session.openingAmount)}</dd>
			<dt class="text-fg-muted">Ventas en efectivo</dt>
			<dd class="text-right">{formatCOP(summary.byMethod.CASH.total)}</dd>
			{#if summary.creditPaymentsCash}
				<dt class="text-fg-muted">Abonos de clientes en efectivo</dt>
				<dd class="text-right">{formatCOP(summary.creditPaymentsCash)}</dd>
			{/if}
			<dt class="text-fg-muted">Devoluciones en efectivo</dt>
			<dd class="text-right">{formatCOP(summary.refundsCash)}</dd>
			<dt class="pt-2 text-base font-semibold">Efectivo esperado</dt>
			<dd class="figure pt-2 text-right text-2xl font-semibold tracking-tight">
				{formatCOP(summary.expectedCash)}
			</dd>
			{#if session.countedCash != null && session.difference != null}
				{@const difference = Number(session.difference)}
				<dt class="text-fg-muted">Contado</dt>
				<dd class="text-right">{formatCOP(session.countedCash)}</dd>
				<dt class="text-fg-muted">Diferencia</dt>
				<dd class="text-right">
					<Badge tone={differenceTone(difference)}>{differenceLabel(difference)}</Badge>
				</dd>
			{/if}
		</dl>
	</section>

	{#if session.notes}
		<p class="text-sm"><span class="text-fg-muted">Notas:</span> {session.notes}</p>
	{/if}
</div>
