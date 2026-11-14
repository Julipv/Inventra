<script lang="ts">
	import { healthApi } from "$lib/api";
	import { ApiError } from "$lib/api/client";
	import { networkApi } from "$lib/api/network";
	import { configService, normalizeApiUrl } from "$lib/services/config";
	import { setupStore } from "../stores/setup.store";
	import { setupService } from "../services/setup.service";

	let masterEndpoint = "";
	let nodeToken = "";
	let error: string | null = null;
	let loading = false;

	function goBack() {
		setupService.next("NODE_TYPE");
	}

	async function connect() {
		error = null;
		const apiBaseUrl = normalizeApiUrl(masterEndpoint);
		const token = nodeToken.trim();
		if (!apiBaseUrl || !token) {
			error = "Ingresa la direccion de la Master y el token de nodo";
			return;
		}

		loading = true;
		try {
			try {
				await healthApi.check(apiBaseUrl);
			} catch {
				error = `No se puede conectar con la Master en ${apiBaseUrl}`;
				return;
			}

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
				error = err instanceof ApiError && err.status !== 401 ? err.message : "Token de nodo invalido";
			}
		} finally {
			loading = false;
		}
	}
</script>

<div class="step">
	<header>
		<h1>Conectar a la Master</h1>
		<p>Estos datos te los entrega el administrador de la Master.</p>
	</header>

	<form on:submit|preventDefault={connect}>
		<label>
			<span>Direccion del servidor Master</span>
			<input
				type="url"
				bind:value={masterEndpoint}
				placeholder="http://192.168.1.10:3000"
				required
				disabled={loading}
			/>
		</label>

		<label>
			<span>Token de nodo (entregado por el admin)</span>
			<input
				type="text"
				bind:value={nodeToken}
				placeholder="nsk_..."
				required
				disabled={loading}
			/>
		</label>

		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}

		<div class="actions">
			<button type="button" class="ghost" on:click={goBack} disabled={loading}>Atras</button>
			<button type="submit" class="primary" disabled={loading}>
				{loading ? "Validando..." : "Conectar"}
			</button>
		</div>
	</form>
</div>

<style>
	.step {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	header h1 {
		margin: 0 0 6px;
		font-size: 1.8rem;
	}

	header p {
		margin: 0;
		color: #94a3b8;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		color: var(--text-secondary, #cbd5e1);
		font-size: 0.9rem;
	}

	input {
		padding: 11px 13px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
		outline: none;
	}

	input:focus {
		border-color: #22c55e;
	}

	.actions {
		display: flex;
		justify-content: space-between;
		margin-top: 8px;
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

	.error {
		color: #ef4444;
	}
</style>
