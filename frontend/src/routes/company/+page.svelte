<script lang="ts">
	import { onMount } from "svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import ListState from "$lib/components/ui/ListState.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { formatDate } from "$lib/format";
	import { companyStore } from "$lib/stores/company.store";

	let name = $state("");
	let saving = $state(false);
	let result = $state<{ tone: "success" | "danger"; text: string } | null>(null);

	async function load() {
		try {
			name = (await companyStore.load()).name;
		} catch {
			// El store conserva el error y ListState lo muestra con Reintentar.
		}
	}

	onMount(load);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = null;
		try {
			await companyStore.update(name.trim());
			result = { tone: "success", text: "Cambios guardados" };
		} catch (err) {
			result = { tone: "danger", text: err instanceof Error ? err.message : "No se pudo guardar" };
		} finally {
			saving = false;
		}
	}
</script>

<div class="mx-auto grid max-w-2xl gap-6">
	<ListState
		loading={$companyStore.loading && !$companyStore.current}
		error={$companyStore.current ? null : $companyStore.error}
		onretry={load}
		empty={false}
		emptyText=""
	>
		<Panel title="Datos del negocio" description="El nombre aparece en el inicio de todas las cajas">
			<form onsubmit={save} class="grid gap-4">
				<Field label="Nombre de la empresa">
					<input bind:value={name} required minlength="2" disabled={saving} class="input" />
				</Field>
				{#if $companyStore.current}
					<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
						<dt class="text-fg-muted">Creada</dt>
						<dd>{formatDate($companyStore.current.createdAt)}</dd>
						<dt class="text-fg-muted">Identificador</dt>
						<dd class="break-all text-fg-muted">{$companyStore.current.id}</dd>
					</dl>
				{/if}
				{#if result}
					<Notice tone={result.tone}>{result.text}</Notice>
				{/if}
				<div>
					<Button type="submit" variant="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</Button>
				</div>
			</form>
		</Panel>
	</ListState>
</div>
