<script lang="ts">
	import { onMount } from "svelte";
	import { Mail } from "@lucide/svelte";
	import type { ReceiptHeader } from "$lib/api";
	import { mailApi } from "$lib/api/mail";
	import type { Sale } from "$lib/api/sales";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { errorMessage, saleNumber } from "$lib/format";
	import { receiptPdfBase64 } from "$features/sales/receiptPdf";

	// El botón solo aparece si el administrador activó el correo.
	let {
		sale,
		company,
		class: className = "",
		label = "Enviar por correo",
	}: { sale: Sale; company: ReceiptHeader | null; class?: string; label?: string } = $props();

	let enabled = $state(false);
	let open = $state(false);
	let to = $state("");
	let saveToCustomer = $state(true);
	let sending = $state(false);
	let result = $state<{ tone: "success" | "danger"; text: string } | null>(null);
	const formId = $props.id();

	const customer = $derived(sale.customer ?? null);
	// Correo guardado en el cliente durante esta sesión (la venta en pantalla no se modifica).
	let savedEmail = $state<string | null>(null);
	const canSave = $derived(Boolean(customer && !customer.email && !savedEmail));

	onMount(() => {
		mailApi.status().then(
			(s) => (enabled = s.enabled),
			() => {},
		);
	});

	function start() {
		to = customer?.email ?? savedEmail ?? "";
		saveToCustomer = true;
		result = null;
		open = true;
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		sending = true;
		result = null;
		try {
			const sent = await mailApi.sendReceipt({
				saleId: sale.id,
				to: to.trim(),
				saveToCustomer: canSave && saveToCustomer,
				pdfBase64: receiptPdfBase64(sale, company),
			});
			if (sent.savedToCustomer) savedEmail = sent.to;
			result = { tone: "success", text: `Comprobante ${saleNumber(sale)} enviado a ${sent.to}.` };
		} catch (err) {
			result = { tone: "danger", text: errorMessage(err, "No se pudo enviar el correo") };
		} finally {
			sending = false;
		}
	}
</script>

{#if enabled}
	<Button variant="ghost" iconOnly={Boolean(className)} class={className} onclick={start}>
		<Mail size={className ? 20 : 18} aria-hidden="true" />
		{label}
	</Button>

	<Modal bind:open title="Enviar comprobante por correo" size="sm">
		<form id={formId} onsubmit={send} class="grid gap-4">
			<Field label="Correo del cliente">
				<input bind:value={to} type="email" required autocomplete="email" disabled={sending} class="input" />
			</Field>
			{#if canSave && customer}
				<label class="flex items-start gap-3 text-sm">
					<input bind:checked={saveToCustomer} type="checkbox" disabled={sending} class="mt-0.5" />
					<span>Guardar este correo en el cliente <b>{customer.name}</b></span>
				</label>
			{/if}
			{#if result}<Notice tone={result.tone}>{result.text}</Notice>{/if}
		</form>
		{#snippet footer()}
			<Button variant="ghost" onclick={() => (open = false)}>{result?.tone === "success" ? "Listo" : "Cancelar"}</Button>
			<Button type="submit" form={formId} variant="primary" disabled={sending}>{sending ? "Enviando…" : "Enviar"}</Button>
		{/snippet}
	</Modal>
{/if}
