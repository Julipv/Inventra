<script lang="ts">
	import { reachServer } from "$lib/api";
	import { ApiError } from "$lib/api/client";
	import { networkApi } from "$lib/api/network";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { configService } from "$lib/services/config";
	import { setupService } from "../services/setup.service";
	import { setupStore } from "../stores/setup.store";

	let masterEndpoint = $state("");
	let nodeToken = $state("");
	let error = $state<string | null>(null);
	let loading = $state(false);

	async function connect(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		loading = true;
		try {
			const apiBaseUrl = await reachServer(masterEndpoint);
			const token = nodeToken.trim();
			try {
				const node = await networkApi.getSelf(apiBaseUrl, token);
				configService.save({
					installed: true,
					nodeRole: "SECONDARY",
					apiBaseUrl,
					nodeToken: token,
					nodeId: node.id,
					nodeName: node.name,
				});
				setupStore.update((s) => ({ ...s, data: { ...s.data, nodeName: node.name } }));
				setupService.next("SUMMARY");
			} catch (err) {
				error = err instanceof ApiError && err.status !== 401 ? err.message : "Token de caja invalido";
			}
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo conectar con la caja principal";
		} finally {
			loading = false;
		}
	}
</script>

<div class="grid gap-6">
	<header class="grid gap-1">
		<h1 class="text-2xl font-semibold tracking-tight">Conectar a la caja principal</h1>
		<p class="text-fg-muted">El administrador te entrega estos datos desde la seccion Red.</p>
	</header>

	<form onsubmit={connect} class="grid gap-4">
		<Field label="Direccion de la caja principal" hint="Por ejemplo http://192.168.1.10:3000">
			<input bind:value={masterEndpoint} type="url" required disabled={loading} class="input" />
		</Field>
		<Field label="Token de la caja">
			<input bind:value={nodeToken} required autocomplete="off" spellcheck="false" disabled={loading} class="input" />
		</Field>
		{#if error}
			<Notice>{error}</Notice>
		{/if}
		<div class="mt-2 flex justify-between gap-3">
			<Button variant="ghost" disabled={loading} onclick={() => setupService.next("NODE_TYPE")}>Atras</Button>
			<Button type="submit" variant="primary" disabled={loading}>{loading ? "Validando…" : "Conectar"}</Button>
		</div>
	</form>
</div>
