<script lang="ts">
	import { onMount } from "svelte";

	import SplashLogo from "$lib/components/layout/Logo.svelte";
	import { configService, normalizeApiUrl } from "$lib/services/config";

	import { startup } from "$features/splash/services/startup";
	import { splashStore } from "$features/splash/stores/splash.store";

	let editingServer = false;
	let apiBaseUrl = "";

	onMount(startup);

	function editServer() {
		apiBaseUrl = configService.load().apiBaseUrl;
		editingServer = true;
	}

	function saveServer() {
		const url = normalizeApiUrl(apiBaseUrl);
		if (!url) return;
		configService.save({ apiBaseUrl: url });
		editingServer = false;
		startup();
	}
</script>

<div class="splash">
	<div class="content">
		<SplashLogo />

		<h1>Inventra</h1>

		<p>Inventory Management System</p>

		{#if $splashStore.error}
			<p class="error" role="alert">{$splashStore.error}</p>

			{#if editingServer}
				<form on:submit|preventDefault={saveServer}>
					<label>
						<span>Direccion del servidor</span>
						<input type="url" bind:value={apiBaseUrl} placeholder="http://192.168.1.10:3000" required />
					</label>
					<div class="actions">
						<button type="button" class="ghost" on:click={() => (editingServer = false)}>Cancelar</button>
						<button type="submit" class="primary">Guardar y reintentar</button>
					</div>
				</form>
			{:else}
				<div class="actions">
					<button type="button" class="ghost" on:click={editServer}>Cambiar servidor</button>
					<button type="button" class="primary" on:click={startup}>Reintentar</button>
				</div>
			{/if}
		{:else}
			<div class="loader">
				<div
					class="progress"
					style={`width: ${$splashStore.progress}%`}
				></div>
			</div>

			<span>{$splashStore.label}</span>

			<small>{$splashStore.progress}%</small>
		{/if}
	</div>
</div>

<style>
	.splash {
		width: 100%;
		height: 100vh;

		display: flex;
		align-items: center;
		justify-content: center;

		background: var(--background);
	}

	.content {
		width: 360px;

		display: flex;
		flex-direction: column;
		align-items: center;

		gap: 18px;
	}

	h1 {
		margin: 0;

		font-size: 2rem;
		font-weight: 700;
	}

	p {
		margin: 0;

		color: var(--text-secondary);
	}

	.loader {
		width: 100%;
		height: 8px;

		border-radius: 999px;

		background: #1f2937;

		overflow: hidden;
	}

	.progress {
		height: 100%;

		background: #22c55e;

		border-radius: inherit;

		transition: width 350ms ease;
	}

	span {
		font-size: .9rem;
		color: #94a3b8;
	}

	small {
		font-size: .8rem;
		color: #64748b;
	}

	.error {
		color: #ef4444;
		text-align: center;
	}

	form,
	label {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	label span {
		color: #cbd5e1;
	}

	input {
		padding: 11px 13px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	.actions {
		display: flex;
		justify-content: center;
		gap: 12px;
	}

	button {
		padding: 11px 18px;
		border-radius: 10px;
		font-weight: 600;
		cursor: pointer;
		border: none;
	}

	.primary {
		background: #22c55e;
		color: white;
	}

	.ghost {
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
	}
</style>