<script lang="ts">
	import { Minus, Plus } from "@lucide/svelte";
	import { salesApi, type CreateReturnPayload, type ReturnedItem, type SaleDetail, type SaleReturn } from "$lib/api/sales";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatCOP, PAYMENT_LABEL } from "$lib/format";
	import { actionError, refundPreview, remaining } from "./sales";

	let {
		sale,
		onreturned,
		onfailed,
		onclose,
	}: { sale: SaleDetail; onreturned: (saleReturn: SaleReturn) => void; onfailed: () => void; onclose: () => void } = $props();

	const formId = $props.id();

	let open = $state(true);
	let quantities = $state<Record<string, number>>({});
	let refundMethod = $state<CreateReturnPayload["refundMethod"]>("ORIGINAL");
	let reason = $state("");
	let busy = $state(false);
	let error = $state<string | null>(null);

	// Tras refrescar el detalle lo disponible puede bajar: lo digitado nunca lo supera.
	const chosen = (item: ReturnedItem) => Math.min(quantities[item.id] ?? 0, remaining(item));

	const returnable = $derived(sale.items.filter((item) => remaining(item) > 0));
	const lines = $derived(returnable.map((item) => ({ item, quantity: chosen(item) })).filter(({ quantity }) => quantity > 0));
	const total = $derived(lines.reduce((sum, { item, quantity }) => sum + refundPreview(item, quantity).amount, 0));
	const methodLabel = $derived(PAYMENT_LABEL[refundMethod === "CASH" ? "CASH" : sale.paymentMethod]);

	const setQuantity = (item: ReturnedItem, value: number) =>
		(quantities[item.id] = Number.isFinite(value) ? Math.max(value, 0) : 0);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = null;
		try {
			const saleReturn = await salesApi.createReturn(sale.id, {
				items: lines.map(({ item, quantity }) => ({ saleItemId: item.id, quantity })),
				refundMethod,
				reason: reason.trim() || undefined,
			});
			open = false;
			onreturned(saleReturn);
		} catch (err) {
			error = actionError(err, "No se pudo registrar la devolucion");
			onfailed();
		} finally {
			busy = false;
		}
	}
</script>

<Modal bind:open title="Devolver productos" size="lg" {onclose}>
	<form id={formId} onsubmit={submit} class="grid gap-5">
		<Table label="Productos a devolver" rows={returnable.length} empty="Ya se devolvieron todos los productos">
			{#snippet head()}
				<th>Producto</th>
				<th class="text-right">Disponible</th>
				<th class="text-center">Devolver</th>
				<th class="text-right">Reintegro</th>
			{/snippet}
			{#each returnable as item (item.id)}
				{@const name = item.product?.name ?? "Producto"}
				{@const quantity = chosen(item)}
				<tr>
					<td>
						<span class="block font-medium">{name}</span>
						<span class="text-sm text-fg-muted tabular-nums">{formatCOP(item.unitPrice)} c/u</span>
					</td>
					<td class="text-right tabular-nums">{remaining(item)}</td>
					<td>
						<div class="flex items-center justify-center gap-1">
							<Button iconOnly aria-label="Restar uno a {name}" disabled={quantity <= 0} onclick={() => setQuantity(item, quantity - 1)}>
								<Minus size={18} aria-hidden="true" />
							</Button>
							<input
								type="number"
								min="0"
								max={remaining(item)}
								step="0.01"
								value={quantity}
								onchange={(e) => setQuantity(item, e.currentTarget.valueAsNumber)}
								aria-label="Cantidad a devolver de {name}"
								class="min-h-11 w-20 rounded-lg border border-border bg-bg text-center text-base tabular-nums"
							/>
							<Button
								iconOnly
								aria-label="Sumar uno a {name}"
								disabled={quantity >= remaining(item)}
								onclick={() => setQuantity(item, quantity + 1)}
							>
								<Plus size={18} aria-hidden="true" />
							</Button>
						</div>
					</td>
					<td class="text-right font-medium whitespace-nowrap tabular-nums">
						{quantity > 0 ? formatCOP(refundPreview(item, quantity).amount) : "—"}
					</td>
				</tr>
			{/each}
		</Table>

		{#if sale.paymentMethod === "CASH"}
			<p class="text-fg-muted">El reintegro se entrega en efectivo y sale de tu caja abierta.</p>
		{:else}
			<fieldset class="grid gap-2">
				<legend class="mb-2 text-sm font-medium text-fg-muted">Reintegrar por</legend>
				<div class="grid gap-2 sm:grid-cols-2">
					{#each [["ORIGINAL", `${PAYMENT_LABEL[sale.paymentMethod]}, como se pago`], ["CASH", "Efectivo de tu caja abierta"]] as [value, label] (value)}
						<label
							class="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus {refundMethod ===
							value
								? 'border-accent bg-surface-2 text-fg'
								: 'border-border text-fg-muted hover:bg-surface-2 hover:text-fg'}"
						>
							<input type="radio" name="refund-method" {value} bind:group={refundMethod} class="sr-only" />
							{label}
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}

		<Field label="Motivo (opcional)">
			<textarea bind:value={reason} rows="2" maxlength="300" class="input py-2"></textarea>
		</Field>

		{#if error}
			<Notice>{error}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<div class="mr-auto grid">
			<span class="text-sm text-fg-muted">Reintegro en {methodLabel.toLowerCase()}</span>
			<span class="text-xl font-semibold tabular-nums">{formatCOP(total)}</span>
		</div>
		<Button variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="primary" disabled={busy || lines.length === 0}>
			{busy ? "Registrando…" : "Registrar devolucion"}
		</Button>
	{/snippet}
</Modal>
