<script lang="ts">
	import { Vault } from "@lucide/svelte";
	import { cashApi, type CashSession } from "$lib/api/cash";
	import { ApiError } from "$lib/api/client";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { formatCOP } from "$lib/format";
	import type { ClosedNotice } from "./cash";

	let {
		pendingItems,
		closedNotice,
		onopened,
	}: {
		pendingItems: number;
		closedNotice: ClosedNotice | null;
		onopened: (session: CashSession) => void;
	} = $props();

	const OPENING_AMOUNTS = [50000, 100000, 200000, 300000];

	let amount = $state<number | null>(null);
	let submitting = $state(false);
	let error = $state<string | null>(null);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting || amount == null) return;
		submitting = true;
		error = null;
		try {
			onopened(await cashApi.open(amount));
		} catch (err) {
			// Otra pestana ya abrio la caja: se adopta esa en vez de fallar.
			const existing =
				err instanceof ApiError && err.code === "CASH_SESSION_OPEN"
					? await cashApi.current().catch(() => null)
					: null;
			if (existing) onopened(existing);
			else error = err instanceof Error ? err.message : "No se pudo abrir la caja";
		} finally {
			submitting = false;
		}
	}
</script>

<section
	aria-labelledby="open-cash-title"
	class="mx-auto grid w-full max-w-md content-start gap-6 rounded-xl border border-border bg-surface p-6"
>
	<header class="grid gap-2">
		<Vault size={28} strokeWidth={1.5} class="text-accent" aria-hidden="true" />
		<h2 id="open-cash-title" class="text-2xl font-semibold tracking-tight">Abrir caja</h2>
		<p class="text-fg-muted">Cuenta el efectivo con el que empiezas el turno y regístralo como base.</p>
	</header>

	{#if closedNotice}
		<Notice tone={closedNotice.tone}>{closedNotice.text}</Notice>
	{/if}
	{#if pendingItems > 0}
		<Notice tone="warning">
			Tu venta en curso ({pendingItems}
			{pendingItems === 1 ? "producto" : "productos"}) se conserva: abre la caja para cobrarla.
		</Notice>
	{/if}

	<form onsubmit={submit} class="grid gap-4">
		<Field label="Base en efectivo">
			<!-- svelte-ignore a11y_autofocus -->
			<input
				bind:value={amount}
				type="number"
				min="0"
				step="any"
				inputmode="numeric"
				required
				autofocus
				class="input min-h-12 text-xl tabular-nums"
			/>
		</Field>
		<div class="grid grid-cols-2 gap-2" role="group" aria-label="Montos rapidos">
			{#each OPENING_AMOUNTS as value (value)}
				<Button class="tabular-nums" onclick={() => (amount = value)}>{formatCOP(value)}</Button>
			{/each}
		</div>
		{#if error}
			<Notice>{error}</Notice>
		{/if}
		<Button type="submit" variant="primary" class="min-h-12" disabled={submitting || amount == null}>
			{submitting ? "Abriendo…" : amount == null ? "Abrir caja" : `Abrir caja con ${formatCOP(amount)}`}
		</Button>
	</form>
</section>
