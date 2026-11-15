<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { CircleCheck } from "@lucide/svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import { setupStore } from "../stores/setup.store";

	const data = $derived($setupStore.data);
	const isMaster = $derived(data.nodeRole === "MASTER");
</script>

<div class="grid justify-items-center gap-6 py-4 text-center">
	<CircleCheck size={48} strokeWidth={1.5} class="text-success" aria-hidden="true" />
	<div class="grid gap-2">
		<h1 class="text-2xl font-semibold tracking-tight">Instalacion completa</h1>
		<p class="max-w-md text-fg-muted">
			{#if isMaster}
				La empresa <strong class="text-fg">{data.companyName}</strong> quedo creada. Entra con la cuenta de administrador.
			{:else}
				La caja <strong class="text-fg">{data.nodeName}</strong> quedo conectada. Entra para empezar a vender.
			{/if}
		</p>
	</div>

	<div class="w-full max-w-md rounded-lg border border-border bg-bg p-5 text-left">
		<h2 class="mb-2 font-semibold">Siguientes pasos</h2>
		<ul class="grid list-disc gap-1 pl-5 text-fg-muted">
			{#if isMaster}
				<li>Crea los usuarios de los cajeros en Usuarios</li>
				<li>Registra tus productos</li>
				<li>Si tienes mas cajas, registralas en Red</li>
			{:else}
				<li>Revisa la conexion con la caja principal en Red</li>
				<li>Las ventas sin conexion se envian solas al volver la red</li>
			{/if}
		</ul>
	</div>

	<Button variant="primary" class="min-h-12 px-8" onclick={() => goto(resolve("/login"))}>Iniciar sesion</Button>
</div>
