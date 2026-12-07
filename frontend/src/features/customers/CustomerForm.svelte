<script lang="ts">
	import { customersApi, type Customer } from "$lib/api";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { errorMessage } from "$lib/format";

	// Un solo formulario para la pantalla de Clientes y para el cobro: así se agrega igual en los dos lados.
	let {
		open = $bindable(false),
		customer = null,
		initialName = "",
		onsaved,
	}: {
		open: boolean;
		/** Con cliente, edita; sin él, crea uno nuevo. */
		customer?: Customer | null;
		/** Texto que se buscó en el cobro: se usa como nombre de partida. */
		initialName?: string;
		onsaved: (customer: Customer) => void;
	} = $props();

	const formId = $props.id();
	let form = $state({ name: "", idNumber: "", phone: "", email: "" });
	let error = $state<string | null>(null);
	let saving = $state(false);

	$effect(() => {
		if (!open) return;
		form = {
			name: customer?.name ?? initialName.trim(),
			idNumber: customer?.idNumber ?? "",
			phone: customer?.phone ?? "",
			email: customer?.email ?? "",
		};
		error = null;
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		event.stopPropagation();
		saving = true;
		error = null;
		const input = {
			name: form.name.trim(),
			idNumber: form.idNumber.trim() || null,
			phone: form.phone.trim() || null,
			email: form.email.trim() || null,
		};
		try {
			const saved = customer ? await customersApi.update(customer.id, input) : await customersApi.create(input);
			open = false;
			onsaved(saved);
		} catch (err) {
			error = errorMessage(err, "No se pudo guardar el cliente");
		} finally {
			saving = false;
		}
	}
</script>

<Modal bind:open title={customer ? "Editar cliente" : "Nuevo cliente"}>
	<form id={formId} onsubmit={save} class="grid gap-4 sm:grid-cols-2">
		<Field label="Nombre o razón social" class="sm:col-span-2">
			<!-- svelte-ignore a11y_autofocus -->
			<input bind:value={form.name} required minlength="2" maxlength="120" autofocus class="input" />
		</Field>
		<Field label="Cédula o NIT (opcional)" hint="Sale en el comprobante">
			<input bind:value={form.idNumber} maxlength="60" class="input" />
		</Field>
		<Field label="Teléfono (opcional)">
			<input bind:value={form.phone} type="tel" maxlength="60" class="input" />
		</Field>
		<Field label="Correo (opcional)" class="sm:col-span-2">
			<input bind:value={form.email} type="email" maxlength="120" class="input" />
		</Field>
		{#if error}
			<div class="sm:col-span-2"><Notice>{error}</Notice></div>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (open = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="primary" disabled={saving}>
			{saving ? "Guardando…" : customer ? "Guardar cambios" : "Agregar cliente"}
		</Button>
	{/snippet}
</Modal>
