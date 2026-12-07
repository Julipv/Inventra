<script lang="ts">
	import { Minus, Percent, Plus, ScanBarcode, X } from "@lucide/svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import { formatCOP, UNIT_LABEL } from "$lib/format";
	import { lineGross, lineTotal, totals, type Cart } from "./cart";

	let {
		cart,
		selectedId = $bindable(),
		overStock = {},
		onqty,
		ondiscount,
		onremove,
		onclear,
		oncheckout,
	}: {
		cart: Cart;
		selectedId: string | null;
		/** Líneas donde se pidió más de lo que hay en inventario. */
		overStock?: Record<string, boolean>;
		onqty: (productId: string, qty: number) => void;
		ondiscount: (productId: string, amount: number) => void;
		onremove: (productId: string) => void;
		onclear: () => void;
		oncheckout: () => void;
	} = $props();

	const summary = $derived(totals(cart));
	// Línea con el editor de descuento abierto.
	let discountId = $state<string | null>(null);
	const PERCENTS = [5, 10, 15];

	function commitQty(input: HTMLInputElement, productId: string) {
		onqty(productId, input.valueAsNumber);
		// Una cantidad rechazada (vacía, cero, sobre stock) vuelve al valor real de la linea.
		input.value = String(cart.lines.find((l) => l.productId === productId)?.quantity ?? "");
	}
</script>

<section aria-labelledby="cart-title" class="flex min-h-0 flex-col rounded-lg border border-border bg-surface">
	<header class="flex items-center justify-between gap-3 border-b border-border py-2 pr-2 pl-5">
		<h2 id="cart-title" class="text-lg font-semibold">
			Venta actual
			<span class="ml-1 text-sm font-normal text-fg-muted tabular-nums">
				{summary.items}
				{summary.items === 1 ? "producto" : "productos"}
			</span>
		</h2>
		<Button variant="ghost" disabled={summary.items === 0} onclick={onclear}>Vaciar</Button>
	</header>

	{#if summary.items === 0}
		<div class="grid flex-1 place-content-center justify-items-center gap-3 p-8 text-center text-fg-muted">
			<ScanBarcode size={36} strokeWidth={1.5} aria-hidden="true" />
			<p class="max-w-56">Escanea un código o elige un producto del catálogo</p>
		</div>
	{:else}
		<ul class="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
			{#each cart.lines as line (line.productId)}
				{@const selected = line.productId === selectedId}
				<li
					aria-current={selected || undefined}
					class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 border-l-3 px-4 py-3 {selected
						? 'border-l-accent bg-surface-2'
						: 'border-l-transparent'}"
				>
					<button
						type="button"
						onclick={() => (selectedId = line.productId)}
						class="min-h-11 cursor-pointer text-left"
					>
						<span class="block leading-snug font-medium">{line.name}</span>
						<span class="block text-sm text-fg-muted tabular-nums">
							{formatCOP(line.unitPrice)} / {UNIT_LABEL[line.unit]}
						</span>
					</button>
					<Button variant="ghost" iconOnly aria-label="Quitar {line.name}" onclick={() => onremove(line.productId)}>
						<X size={18} aria-hidden="true" />
					</Button>

					<div class="flex items-center gap-1">
						<Button
							iconOnly
							aria-label="Restar uno a {line.name}"
							disabled={line.quantity <= 1}
							onclick={() => onqty(line.productId, line.quantity - 1)}
						>
							<Minus size={18} aria-hidden="true" />
						</Button>
						<input
							type="number"
							min="0.01"
							max={line.stock}
							step={line.unit === "KG" ? 0.01 : 1}
							value={line.quantity}
							onchange={(e) => commitQty(e.currentTarget, line.productId)}
							onfocus={() => (selectedId = line.productId)}
							aria-label="Cantidad de {line.name}"
							class="min-h-11 w-20 rounded-lg border border-border bg-bg text-center text-base tabular-nums"
						/>
						<Button
							iconOnly
							aria-label="Sumar uno a {line.name}"
							onclick={() => onqty(line.productId, line.quantity + 1)}
						>
							<Plus size={18} aria-hidden="true" />
						</Button>
					</div>
					<div class="grid justify-items-end self-center">
						{#if line.discount}
							<span class="text-sm text-fg-muted line-through tabular-nums">{formatCOP(lineGross(line))}</span>
						{/if}
						<p class="text-lg font-semibold tabular-nums">{formatCOP(lineTotal(line))}</p>
					</div>
					{#if overStock[line.productId]}
						<p role="alert" class="col-span-2 text-sm font-medium text-warning">
							Solo hay {line.stock} {UNIT_LABEL[line.unit]} en inventario: no se puede vender más.
						</p>
					{/if}

					{#if discountId === line.productId}
						<div class="col-span-2 flex flex-wrap items-center gap-2">
							<label class="flex items-center gap-2 text-sm text-fg-muted">
								Descuento $
								<input
									type="number"
									min="0"
									step="any"
									inputmode="numeric"
									value={line.discount ?? 0}
									onchange={(e) => ondiscount(line.productId, e.currentTarget.valueAsNumber || 0)}
									aria-label="Descuento en pesos para {line.name}"
									class="min-h-10 w-28 rounded-lg border border-border bg-bg px-2 text-right text-base text-fg tabular-nums"
								/>
							</label>
							{#each PERCENTS as percent (percent)}
								<Button onclick={() => ondiscount(line.productId, (lineGross(line) * percent) / 100)}>{percent} %</Button>
							{/each}
							<Button variant="ghost" onclick={() => (ondiscount(line.productId, 0), (discountId = null))}>Quitar</Button>
						</div>
					{:else if selected}
						<button
							type="button"
							class="col-span-2 flex min-h-9 w-fit items-center gap-1.5 rounded-md px-2 text-sm text-fg-muted hover:bg-surface hover:text-fg"
							onclick={() => (discountId = line.productId)}
						>
							<Percent size={14} aria-hidden="true" />
							{line.discount ? `Descuento ${formatCOP(line.discount)}` : "Agregar descuento"}
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	<footer class="grid gap-4 border-t border-border p-5">
		{#if summary.discount > 0}
			<p class="flex justify-between gap-4 text-sm text-fg-muted tabular-nums">
				<span>Descuentos</span>
				<span>−{formatCOP(summary.discount)}</span>
			</p>
		{/if}
		<div class="flex items-baseline justify-between gap-4">
			<span class="text-fg-muted">Total</span>
			<output class="figure text-3xl font-semibold tracking-tight tabular-nums" aria-live="polite">
				{formatCOP(summary.subtotal)}
			</output>
		</div>
		<Button variant="primary" class="min-h-14 text-lg" disabled={summary.items === 0} onclick={oncheckout}>
			Cobrar
			<kbd class="rounded border border-current/30 px-1.5 text-xs font-normal">F4</kbd>
		</Button>
	</footer>
</section>
