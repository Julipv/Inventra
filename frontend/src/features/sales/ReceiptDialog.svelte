<script lang="ts">
	import { onMount } from "svelte";
	import { FileDown, Printer } from "@lucide/svelte";
	import { companiesApi, type ReceiptHeader } from "$lib/api";
	import type { Sale } from "$lib/api/sales";
	import Button from "$lib/components/ui/Button.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { HELP } from "$lib/help";
	import { errorMessage, saleNumber } from "$lib/format";
	import { printElement } from "$lib/print";
	import Receipt, { type ReceiptLayout } from "$features/pos/Receipt.svelte";
	import { saveReceiptPdf } from "./receiptPdf";
	import SendReceiptEmail from "$features/mail/SendReceiptEmail.svelte";
	import SavedPdfNotice from "./SavedPdfNotice.svelte";

	let { sale, onclose }: { sale: Sale; onclose: () => void } = $props();

	const LAYOUTS: Array<[ReceiptLayout, string]> = [
		["letter", "Hoja carta"],
		["ticket", "Tirilla 80 mm"],
	];

	let open = $state(true);
	let layout = $state<ReceiptLayout>("letter");
	let company = $state<ReceiptHeader | null>(null);
	let error = $state<string | null>(null);
	let preview = $state<HTMLDivElement>();

	onMount(() => {
		companiesApi.receiptHeader().then(
			(header) => (company = header),
			() => {},
		);
	});

	async function print() {
		const element = preview?.querySelector<HTMLElement>(".print-receipt");
		if (!element) return;
		error = null;
		try {
			await printElement(element, `Comprobante ${saleNumber(sale)}`);
		} catch (err) {
			error = errorMessage(err, "No se pudo abrir la impresión");
		}
	}

	let saving = $state(false);
	let saved = $state<string | null>(null);

	async function savePdf() {
		error = saved = null;
		saving = true;
		try {
			saved = (await saveReceiptPdf(sale, company, layout)) ?? saved;
		} catch (err) {
			error = errorMessage(err, "No se pudo guardar el PDF");
		} finally {
			saving = false;
		}
	}
</script>

<Modal bind:open title="Comprobante de la venta" size="lg" {onclose}>
	<div class="grid gap-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="inline-flex rounded-lg border border-border p-1" role="radiogroup" aria-label="Formato">
				{#each LAYOUTS as [value, label] (value)}
					<button
						type="button"
						role="radio"
						aria-checked={layout === value}
						class="min-h-9 rounded-md px-3 text-sm font-medium transition-colors duration-100 {layout === value
							? 'bg-surface-2 text-fg'
							: 'text-fg-muted hover:text-fg'}"
						onclick={() => (layout = value)}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		{#if error}
			<Notice>{error}</Notice>
		{:else if saved}
			<SavedPdfNotice path={saved} />
		{/if}

		<div bind:this={preview} class="flex justify-center rounded-lg bg-surface-2 p-4">
			<div class={layout === "ticket" ? "w-[72mm]" : "w-full"}>
				<Receipt {sale} {company} {layout} />
			</div>
		</div>
		<HelpLink href={HELP.print} label="¿No imprime bien? Ver el paso a paso" />
	</div>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cerrar</Button>
		<SendReceiptEmail {sale} {company} />
		<Button disabled={saving} onclick={savePdf}>
			<FileDown size={18} aria-hidden="true" />
			{saving ? "Guardando…" : "Guardar PDF"}
		</Button>
		<Button variant="primary" onclick={print}>
			<Printer size={18} aria-hidden="true" />
			Imprimir
		</Button>
	{/snippet}
</Modal>
