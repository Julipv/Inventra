<script lang="ts">
	import { errorMessage } from "$lib/format";
	import { cashApi, type CashSession, type CashSummary as Summary } from "$lib/api/cash";
	import { ApiError } from "$lib/api/client";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import ListState from "$lib/components/ui/ListState.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { cashDifference, differenceLabel } from "./cash";
	import CashSummary from "./CashSummary.svelte";

	let {
		open = $bindable(false),
		session,
		onclosed,
	}: { open: boolean; session: CashSession; onclosed: (closed: CashSession | null) => void } = $props();

	const formId = $props.id();
	let summary = $state<Summary | null>(null);
	let loadError = $state<string | null>(null);
	let counted = $state<number | null>(null);
	let notes = $state("");
	let submitting = $state(false);
	let error = $state<string | null>(null);

	const difference = $derived(
		summary && counted != null ? cashDifference(counted, summary.expectedCash) : null,
	);

	async function load() {
		summary = null;
		loadError = null;
		try {
			summary = await cashApi.summary(session.id);
		} catch (err) {
			loadError = errorMessage(err, "No se pudo cargar el resumen de la caja");
		}
	}

	$effect(() => {
		if (open) {
			counted = null;
			notes = "";
			error = null;
			load();
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting || counted == null || !summary) return;
		submitting = true;
		error = null;
		try {
			const closed = await cashApi.close(session.id, {
				countedCash: counted,
				notes: notes.trim() || undefined,
			});
			open = false;
			onclosed(closed);
		} catch (err) {
			// Un supervisor ya la cerro: el turno termino igual.
			if (err instanceof ApiError && err.code === "CASH_SESSION_CLOSED") {
				open = false;
				onclosed(null);
			} else {
				error = errorMessage(err, "No se pudo cerrar la caja");
			}
		} finally {
			submitting = false;
		}
	}
</script>

<Modal bind:open title="Cerrar caja" size="md">
	<ListState loading={!summary && !loadError} error={loadError} onretry={load} empty={false} emptyText="">
		{#if summary}
			<form id={formId} onsubmit={submit} class="grid gap-6">
				<CashSummary {summary} />

				<div class="grid gap-4 border-t border-border pt-5">
					<Field label="Efectivo contado">
						<!-- svelte-ignore a11y_autofocus -->
						<input
							bind:value={counted}
							type="number"
							min="0"
							step="any"
							inputmode="numeric"
							required
							autofocus
							aria-describedby="{formId}-difference"
							class="input min-h-12 text-xl tabular-nums"
						/>
					</Field>
					<p
						id="{formId}-difference"
						aria-live="polite"
						class="flex items-baseline justify-between gap-4"
					>
						<span class="text-fg-muted">Diferencia</span>
						{#if difference == null}
							<span class="text-fg-muted">Cuenta el efectivo del cajón</span>
						{:else}
							<span
								class="text-xl font-semibold tabular-nums {difference === 0
									? 'text-success'
									: 'text-warning'}"
							>
								{differenceLabel(difference)}
							</span>
						{/if}
					</p>
					<Field
						label="Notas"
						hint={difference ? "Explica la diferencia si la conoces" : undefined}
					>
						<textarea bind:value={notes} rows="2" maxlength="500" class="input py-2"></textarea>
					</Field>
					{#if error}
						<Notice>{error}</Notice>
					{/if}
				</div>
			</form>
		{/if}
	</ListState>

	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
		<Button
			type="submit"
			form={formId}
			variant="primary"
			class="min-w-40"
			disabled={submitting || difference == null}
		>
			{submitting ? "Cerrando…" : "Cerrar caja"}
		</Button>
	{/snippet}
</Modal>
