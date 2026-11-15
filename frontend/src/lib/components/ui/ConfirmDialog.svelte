<script lang="ts">
	import { errorMessage } from "$lib/format";
	import type { Snippet } from "svelte";
	import Button from "./Button.svelte";
	import Field from "./Field.svelte";
	import Modal from "./Modal.svelte";
	import Notice from "./Notice.svelte";

	let {
		title,
		confirmLabel,
		reasonLabel,
		onconfirm,
		onclose,
		children,
	}: {
		title: string;
		confirmLabel: string;
		/** Con `reasonLabel`, pide un motivo obligatorio (5..300) y lo entrega a `onconfirm`. */
		reasonLabel?: string;
		onconfirm: (reason: string) => unknown;
		onclose: () => void;
		children: Snippet;
	} = $props();

	const formId = $props.id();

	let open = $state(true);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let reason = $state("");

	async function confirm(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = null;
		try {
			await onconfirm(reason.trim());
			open = false;
		} catch (err) {
			error = errorMessage(err, "No se pudo completar la acción");
		} finally {
			busy = false;
		}
	}
</script>

<Modal bind:open {title} size="sm" {onclose}>
	<form id={formId} onsubmit={confirm} class="grid gap-4">
		<p>{@render children()}</p>
		{#if reasonLabel}
			<Field label={reasonLabel} hint="Entre 5 y 300 caracteres">
				<textarea bind:value={reason} rows="3" required minlength="5" maxlength="300" class="input py-2"></textarea>
			</Field>
		{/if}
		{#if error}
			<Notice>{error}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" autofocus onclick={() => (open = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="danger" disabled={busy}>{busy ? "Procesando…" : confirmLabel}</Button>
	{/snippet}
</Modal>
