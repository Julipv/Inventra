<script lang="ts">
	import { onMount } from "svelte";
	import { Plus } from "@lucide/svelte";
	import { providersApi, type Provider } from "$lib/api";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import SearchInput from "$lib/components/ui/SearchInput.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { errorMessage } from "$lib/format";

	const formId = $props.id();
	const emptyForm = () => ({ name: "", nit: "", phone: "", email: "" });

	let providers = $state<Provider[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let search = $state("");

	let formOpen = $state(false);
	let editing = $state<Provider | null>(null);
	let form = $state(emptyForm());
	let formError = $state<string | null>(null);
	let saving = $state(false);
	let removing = $state<Provider | null>(null);

	const filtered = $derived.by(() => {
		const term = search.trim().toLowerCase();
		if (!term) return providers;
		return providers.filter((p) => [p.name, p.nit, p.phone, p.email].some((field) => field?.toLowerCase().includes(term)));
	});

	async function load() {
		loading = true;
		error = null;
		try {
			providers = await providersApi.list();
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar los proveedores");
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function openForm(provider: Provider | null) {
		editing = provider;
		form = provider
			? {
					name: provider.name,
					nit: provider.nit ?? "",
					phone: provider.phone ?? "",
					email: provider.email ?? "",
				}
			: emptyForm();
		formError = null;
		formOpen = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		formError = null;
		const input = {
			name: form.name.trim(),
			nit: form.nit.trim() || null,
			phone: form.phone.trim() || null,
			email: form.email.trim() || null,
		};
		try {
			if (editing) {
				const updated = await providersApi.update(editing.id, input);
				providers = providers.map((p) => (p.id === updated.id ? { ...updated, _count: p._count } : p));
				notice = `Se actualizaron los datos de ${updated.name}`;
			} else {
				const created = await providersApi.create(input);
				providers = [...providers, { ...created, _count: { products: 0 } }].sort((a, b) => a.name.localeCompare(b.name, "es"));
				notice = `${created.name} quedó registrado como proveedor`;
			}
			formOpen = false;
		} catch (err) {
			formError = errorMessage(err, "No se pudo guardar el proveedor");
		} finally {
			saving = false;
		}
	}

	async function remove(provider: Provider) {
		await providersApi.remove(provider.id);
		providers = providers.filter((p) => p.id !== provider.id);
		notice = `${provider.name} fue eliminado`;
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<SearchInput bind:value={search} label="Buscar por nombre, NIT, teléfono o correo" class="w-full max-w-sm" />
		<div class="flex items-center gap-4">
			<p class="text-sm text-fg-muted tabular-nums">{filtered.length} de {providers.length} proveedores</p>
			<Button variant="primary" onclick={() => openForm(null)}>
				<Plus size={18} aria-hidden="true" />
				Nuevo proveedor
			</Button>
		</div>
	</div>

	{#if notice}
		<Notice tone="success">{notice}</Notice>
	{/if}

	<Table
		label="Proveedores"
		rows={filtered.length}
		{loading}
		{error}
		onretry={load}
		empty={search ? `Ningún proveedor coincide con "${search}"` : "Aún no hay proveedores. Agrega a quienes te surten mercancía."}
	>
		{#snippet head()}
			<th>Nombre</th>
			<th>NIT</th>
			<th>Teléfono</th>
			<th>Correo</th>
			<th class="text-right">Productos</th>
			<th><span class="sr-only">Acciones</span></th>
		{/snippet}
		{#each filtered as provider (provider.id)}
			<tr>
				<td class="font-medium">{provider.name}</td>
				<td>{provider.nit || "—"}</td>
				<td>{provider.phone || "—"}</td>
				<td class="max-w-56 truncate">{provider.email || "—"}</td>
				<td class="text-right tabular-nums">{provider._count?.products ?? 0}</td>
				<td class="py-1.5 text-right whitespace-nowrap">
					<Button variant="ghost" onclick={() => openForm(provider)}>Editar</Button>
					{#if !provider._count?.products}
						<Button variant="ghost" onclick={() => (removing = provider)}>Eliminar</Button>
					{/if}
				</td>
			</tr>
		{/each}
	</Table>
</div>

<Modal bind:open={formOpen} title={editing ? "Editar proveedor" : "Nuevo proveedor"}>
	<form id={formId} onsubmit={save} class="grid gap-4 sm:grid-cols-2">
		<Field label="Nombre o razón social" class="sm:col-span-2">
			<input bind:value={form.name} required minlength="2" maxlength="120" class="input" />
		</Field>
		<Field label="NIT (opcional)">
			<input bind:value={form.nit} maxlength="60" class="input" />
		</Field>
		<Field label="Teléfono (opcional)">
			<input bind:value={form.phone} type="tel" maxlength="60" class="input" />
		</Field>
		<Field label="Correo (opcional)" class="sm:col-span-2">
			<input bind:value={form.email} type="email" maxlength="120" class="input" />
		</Field>
		{#if formError}
			<div class="sm:col-span-2"><Notice>{formError}</Notice></div>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (formOpen = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="primary" disabled={saving}>
			{saving ? "Guardando…" : editing ? "Guardar cambios" : "Agregar proveedor"}
		</Button>
	{/snippet}
</Modal>

{#if removing}
	{@const provider = removing}
	<ConfirmDialog
		title="Eliminar proveedor"
		confirmLabel="Eliminar"
		onconfirm={() => remove(provider)}
		onclose={() => (removing = null)}
	>
		Se elimina <strong>{provider.name}</strong>. Solo se puede con proveedores que no tienen productos asignados.
	</ConfirmDialog>
{/if}
