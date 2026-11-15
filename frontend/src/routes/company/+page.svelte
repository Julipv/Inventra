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
	let nit = $state("");
	let address = $state("");
	let phone = $state("");
	let ivaResponsible = $state(true);
	let saving = $state(false);
	let result = $state<{ tone: "success" | "danger"; text: string } | null>(null);

	async function load() {
		try {
			const company = await companyStore.load();
			name = company.name;
			nit = company.nit ?? "";
			address = company.address ?? "";
			phone = company.phone ?? "";
			ivaResponsible = company.ivaResponsible;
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
			await companyStore.update({ name: name.trim(), nit, address, phone, ivaResponsible });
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
		<Panel title="Datos del negocio" description="Estos datos aparecen en el comprobante de venta">
			<form onsubmit={save} class="grid gap-4">
				<Field label="Nombre de la empresa">
					<input bind:value={name} required minlength="2" disabled={saving} class="input" />
				</Field>
				<div class="grid gap-4 sm:grid-cols-2">
					<Field label="NIT (opcional)">
						<input bind:value={nit} maxlength="30" disabled={saving} class="input" />
					</Field>
					<Field label="Telefono (opcional)">
						<input bind:value={phone} type="tel" maxlength="30" disabled={saving} class="input" />
					</Field>
					<Field label="Direccion (opcional)" class="sm:col-span-2">
						<input bind:value={address} maxlength="200" disabled={saving} class="input" />
					</Field>
				</div>
				<label class="flex items-start gap-3">
					<input bind:checked={ivaResponsible} type="checkbox" disabled={saving} class="mt-1" />
					<span class="grid gap-0.5">
						<span class="text-sm font-medium">Responsable de IVA</span>
						<span class="text-xs text-fg-muted">Desactívalo si tu negocio no cobra IVA (no responsable de IVA).</span>
					</span>
				</label>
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
