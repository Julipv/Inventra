<script lang="ts">
	import { onMount } from "svelte";
	import { Download } from "@lucide/svelte";
	import { isTauri } from "@tauri-apps/api/core";
	import { check, type Update } from "@tauri-apps/plugin-updater";
	import { relaunch } from "@tauri-apps/plugin-process";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";

	let update = $state<Update | null>(null);
	let asking = $state(false);

	// Sin internet o sin versiones publicadas simplemente no se muestra nada.
	onMount(() => {
		if (isTauri()) check().then((u) => (update = u), () => {});
	});

	async function install() {
		await update?.downloadAndInstall();
		await relaunch();
	}
</script>

{#if update}
	<Button variant="primary" onclick={() => (asking = true)} title="Hay una versión nueva de Inventra">
		<Download size={18} aria-hidden="true" />
		Actualizar a {update.version}
	</Button>
	{#if asking}
		<ConfirmDialog title="Actualizar Inventra a {update.version}" confirmLabel="Actualizar ahora" onconfirm={install} onclose={() => (asking = false)}>
			Se descarga e instala la versión nueva y la app se reinicia. En la caja principal se hace antes una copia de la base de
			datos; si algo falla, vuelve sola a la versión anterior con los datos intactos. Hazlo cuando no estés cobrando.
		</ConfirmDialog>
	{/if}
{/if}
