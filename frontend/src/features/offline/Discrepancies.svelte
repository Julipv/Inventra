<script lang="ts">
	import { onMount } from "svelte";
	import { networkApi, type Discrepancy } from "$lib/api/network";
	import Button from "$lib/components/ui/Button.svelte";
	import Help from "$lib/components/ui/Help.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { errorMessage, formatCOP, formatDateTime } from "$lib/format";

	const KIND_LABEL: Record<Discrepancy["kind"], string> = {
		NEGATIVE_STOCK: "Stock negativo",
		OLD_PRICE: "Precio anterior",
		INACTIVE_PRODUCT: "Producto desactivado",
	};

	let items = $state<Discrepancy[]>([]);
	let error = $state<string | null>(null);
	let busy = $state<string | null>(null);

	async function load() {
		try {
			items = await networkApi.discrepancies();
			error = null;
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar las diferencias");
		}
	}

	onMount(load);

	async function resolve(id: string) {
		busy = id;
		try {
			await networkApi.resolveDiscrepancy(id);
			items = items.filter((d) => d.id !== id);
		} catch (err) {
			error = errorMessage(err, "No se pudo marcar como revisada");
		} finally {
			busy = null;
		}
	}

	function explain(d: Discrepancy) {
		const q = d.detail.quantity;
		if (d.kind === "NEGATIVE_STOCK") return `Se vendieron ${q} sin conexión y el stock quedó en ${d.detail.stockAfter}. Haz un conteo para corregirlo.`;
		if (d.kind === "OLD_PRICE") return `Se cobró ${formatCOP(d.detail.charged ?? 0)} por unidad; el precio actual es ${formatCOP(d.detail.current ?? 0)}.`;
		return `Se vendieron ${q} de un producto que ya estaba desactivado.`;
	}
</script>

{#if error}
	<Notice>{error}</Notice>
{:else if items.length}
	<section class="slab grid gap-4 p-6" aria-labelledby="discrepancies-title">
		<header class="flex items-center gap-2">
			<h2 id="discrepancies-title" class="text-lg font-semibold">Diferencias por revisar ({items.length})</h2>
			<Help title="Diferencias por revisar">
				Ventas hechas sin conexión que se aceptaron porque ya se habían cobrado, pero dejaron algo inusual. Revisa cada una y
				márcala cuando la hayas corregido.
			</Help>
		</header>
		<ul class="grid gap-2">
			{#each items as d (d.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3">
					<span class="grid gap-0.5">
						<span class="font-medium">{KIND_LABEL[d.kind]} · {d.product.name}</span>
						<span class="text-sm text-fg-muted">{explain(d)}</span>
						<span class="text-xs text-fg-muted">{d.sale.node?.name ?? "Caja"} · venta del {formatDateTime(d.sale.createdAt)}</span>
					</span>
					<Button disabled={busy === d.id} onclick={() => resolve(d.id)}>Marcar revisada</Button>
				</li>
			{/each}
		</ul>
	</section>
{/if}
