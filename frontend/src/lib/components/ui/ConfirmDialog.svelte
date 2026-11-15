<script lang="ts">
	import type { Snippet } from "svelte";
	import Button from "./Button.svelte";
	import Modal from "./Modal.svelte";
	import Notice from "./Notice.svelte";

	let {
		title,
		confirmLabel,
		onconfirm,
		onclose,
		children,
	}: {
		title: string;
		confirmLabel: string;
		onconfirm: () => unknown;
		onclose: () => void;
		children: Snippet;
	} = $props();

	let open = $state(true);
	let busy = $state(false);
	let error = $state<string | null>(null);

	async function confirm() {
		busy = true;
		error = null;
		try {
			await onconfirm();
			open = false;
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo completar la accion";
		} finally {
			busy = false;
		}
	}
</script>

<Modal bind:open {title} size="sm" {onclose}>
	<div class="grid gap-4">
		<p>{@render children()}</p>
		{#if error}
			<Notice>{error}</Notice>
		{/if}
	</div>
	{#snippet footer()}
		<Button variant="ghost" autofocus onclick={() => (open = false)}>Cancelar</Button>
		<Button variant="danger" disabled={busy} onclick={confirm}>{busy ? "Procesando…" : confirmLabel}</Button>
	{/snippet}
</Modal>
