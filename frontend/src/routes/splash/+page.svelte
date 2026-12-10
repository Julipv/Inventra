<script lang="ts">
	import { errorMessage } from "$lib/format";
	import { onMount } from "svelte";
	import { reachServer } from "$lib/api";
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import { HELP } from "$lib/help";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { configService } from "$lib/services/config";
	import { setUpAgain, startup } from "$features/splash/services/startup";
	import { splashStore } from "$features/splash/stores/splash.store";

	let editingServer = $state(false);
	let apiBaseUrl = $state("");
	let serverError = $state<string | null>(null);
	let testing = $state(false);

	onMount(startup);

	function editServer() {
		apiBaseUrl = configService.load().apiBaseUrl;
		serverError = null;
		editingServer = true;
	}

	async function saveServer(event: SubmitEvent) {
		event.preventDefault();
		testing = true;
		serverError = null;
		try {
			configService.save({ apiBaseUrl: await reachServer(apiBaseUrl) });
			editingServer = false;
			startup();
		} catch (err) {
			serverError = errorMessage(err, "No se pudo guardar el servidor");
		} finally {
			testing = false;
		}
	}
</script>

<main class="relative isolate grid h-dvh place-items-center overflow-hidden bg-bg p-4">
	<div class="aurora" aria-hidden="true"></div>
	<div class="grid w-full max-w-sm justify-items-center gap-6 text-center">
		<img src={logo} alt="" class="size-16 object-contain" draggable="false" />
		<h1 class="text-3xl font-semibold">Ivystock</h1>

		{#if $splashStore.error}
			<div class="grid w-full gap-4 text-left">
				<Notice>{$splashStore.error}</Notice>
				{#if editingServer}
					<form onsubmit={saveServer} class="grid gap-4">
						<Field label="Dirección del servidor" hint="Por ejemplo http://192.168.1.10:47300 (el puerto se ve en Red › Esta caja, en la caja principal)">
							<input bind:value={apiBaseUrl} type="url" required disabled={testing} class="input" />
						</Field>
						{#if serverError}
							<Notice>{serverError}</Notice>
						{/if}
						<div class="flex justify-end gap-2">
							<Button variant="ghost" onclick={() => (editingServer = false)}>Cancelar</Button>
							<Button type="submit" variant="primary" disabled={testing}>
								{testing ? "Probando…" : "Probar y guardar"}
							</Button>
						</div>
					</form>
				{:else}
					<div class="flex flex-wrap justify-end gap-2">
						<Button variant="ghost" onclick={setUpAgain}>Configurar esta caja de nuevo</Button>
						<Button variant="ghost" onclick={editServer}>Cambiar servidor</Button>
						<Button variant="primary" onclick={startup}>Reintentar</Button>
					</div>
					<HelpLink href={HELP.cantConnect} />
				{/if}
			</div>
		{:else}
			<div class="grid w-full gap-2">
				<div
					role="progressbar"
					aria-label="Iniciando"
					aria-valuenow={$splashStore.progress}
					aria-valuemin="0"
					aria-valuemax="100"
					class="h-1.5 overflow-hidden rounded-full bg-surface-2"
				>
					<div
						class="h-full origin-left rounded-full bg-accent transition-transform duration-200 ease-out"
						style="transform: scaleX({$splashStore.progress / 100})"
					></div>
				</div>
				<p class="text-sm text-fg-muted" aria-live="polite">{$splashStore.label}</p>
			</div>
		{/if}
	</div>
</main>
