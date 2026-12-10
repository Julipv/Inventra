<script lang="ts">
	import { onMount } from "svelte";
	import { errorMessage } from "$lib/format";
	import { reachServer } from "$lib/api";
	import { ApiError } from "$lib/api/client";
	import { networkApi } from "$lib/api/network";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { HELP } from "$lib/help";
	import PublicNetworkNotice from "$lib/components/PublicNetworkNotice.svelte";
	import { configService } from "$lib/services/config";
	import { discoverMasters, pairWithMaster, type FoundMaster } from "$lib/services/discovery";
	import { setupStore } from "../stores/setup.store";

	let masters = $state<FoundMaster[]>([]);
	let selected = $state<FoundMaster | null>(null);
	let searching = $state(true);
	let manual = $state(false);
	let code = $state("");
	let name = $state("");
	let masterEndpoint = $state("");
	let nodeToken = $state("");
	let error = $state<string | null>(null);
	let loading = $state(false);

	async function search() {
		searching = true;
		error = null;
		try {
			masters = await discoverMasters();
			selected = masters[0] ?? null;
		} catch (err) {
			error = errorMessage(err, "No se pudo buscar en la red");
		} finally {
			searching = false;
		}
	}

	onMount(search);

	function finish(config: { apiBaseUrl: string; nodeToken: string; nodeId: string; nodeName: string; masterId: string | null }) {
		configService.save({ installed: true, nodeRole: "SECONDARY", ...config });
		setupStore.update((s) => ({ ...s, step: "SUMMARY", data: { ...s.data, nodeName: config.nodeName } }));
	}

	async function run(action: () => Promise<void>) {
		error = null;
		loading = true;
		try {
			await action();
		} catch (err) {
			error = errorMessage(err, "No se pudo conectar con la caja principal");
		} finally {
			loading = false;
		}
	}

	function pair(event: SubmitEvent) {
		event.preventDefault();
		const master = selected;
		if (!master) return;
		run(async () => {
			const { node, token, masterId } = await pairWithMaster(master.url, code.trim(), name.trim());
			finish({ apiBaseUrl: master.url, nodeToken: token, nodeId: node.id, nodeName: node.name, masterId });
		});
	}

	// Respaldo para redes que bloquean los anuncios: dirección y token a mano (sin reconexión automática).
	function connectManually(event: SubmitEvent) {
		event.preventDefault();
		run(async () => {
			const apiBaseUrl = await reachServer(masterEndpoint);
			const token = nodeToken.trim();
			const node = await networkApi.getSelf(apiBaseUrl, token).catch((err) => {
				throw err instanceof ApiError && err.status !== 401 ? err : new Error("Token de caja inválido");
			});
			finish({ apiBaseUrl, nodeToken: token, nodeId: node.id, nodeName: node.name, masterId: null });
		});
	}

	const back = () => setupStore.update((s) => ({ ...s, step: "NODE_TYPE" }));
</script>

<div class="grid gap-6">
	<header class="grid gap-1">
		<h1 class="text-2xl font-semibold">Conectar a la caja principal</h1>
		<p class="text-fg-muted">
			En la caja principal entra a <b>Red → Conectar caja</b> para ver el código de 6 dígitos.
		</p>
	</header>

	{#if !manual}
		<form onsubmit={pair} class="grid gap-4">
			<div class="glass flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3" role="status">
				{#if searching}
					<span class="text-fg-muted">Buscando la caja principal en la red…</span>
				{:else if selected}
					<span>Caja principal encontrada en <b>{selected.address}</b></span>
				{:else}
					<span class="text-fg-muted">No se encontró. Revisa que esté encendida y en la misma red.</span>
				{/if}
				<Button variant="ghost" disabled={searching || loading} onclick={search}>Buscar de nuevo</Button>
			</div>
			{#if !searching && !selected}<PublicNetworkNotice />{/if}
			{#if masters.length > 1}
				<Field label="Hay varias cajas principales: elige la de este local">
					<select bind:value={selected} class="input">
						{#each masters as m (m.masterId)}
							<option value={m}>{m.address}</option>
						{/each}
					</select>
				</Field>
			{/if}
			<Field label="Código de 6 dígitos">
				<input
					bind:value={code}
					required
					inputmode="numeric"
					pattern="\d{6}"
					maxlength="6"
					autocomplete="one-time-code"
					disabled={loading}
					class="input figure text-center text-2xl tracking-[0.5em]"
				/>
			</Field>
			<Field label="Nombre de esta caja" hint="Por ejemplo: Caja 2">
				<input bind:value={name} required minlength="2" maxlength="80" disabled={loading} class="input" />
			</Field>
			{#if error}<Notice>{error}</Notice>{/if}
			<div class="mt-2 flex justify-between gap-3">
				<Button variant="ghost" disabled={loading} onclick={back}>Atrás</Button>
				<Button type="submit" variant="primary" disabled={loading || !selected}>{loading ? "Conectando…" : "Conectar"}</Button>
			</div>
		</form>
		<button type="button" class="justify-self-start text-sm text-fg-muted underline" onclick={() => ((manual = true), (error = null))}>
			Opciones avanzadas: conectar con dirección y token
		</button>
		<HelpLink href={HELP.connectBox} />
	{:else}
		<form onsubmit={connectManually} class="grid gap-4">
			<Notice tone="warning">Con este modo la caja no se reconecta sola si la caja principal cambia de dirección.</Notice>
			<Field label="Dirección de la caja principal" hint="Por ejemplo http://192.168.1.10:47300 (el puerto se ve en Red › Esta caja, en la caja principal)">
				<input bind:value={masterEndpoint} type="url" required disabled={loading} class="input" />
			</Field>
			<Field label="Token de la caja">
				<input bind:value={nodeToken} required autocomplete="off" spellcheck="false" disabled={loading} class="input" />
			</Field>
			{#if error}<Notice>{error}</Notice>{/if}
			<div class="mt-2 flex justify-between gap-3">
				<Button variant="ghost" disabled={loading} onclick={() => ((manual = false), (error = null))}>Volver</Button>
				<Button type="submit" variant="primary" disabled={loading}>{loading ? "Validando…" : "Conectar"}</Button>
			</div>
		</form>
		<HelpLink href={HELP.connectManual} />
	{/if}
</div>
