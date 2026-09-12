<script lang="ts">
	import { setupStore } from "../stores/setup.store";
	import { setupService } from "../services/setup.service";

	let masterEndpoint = "";
	let nodeName = "";
	let nodeToken = "";
	let error: string | null = null;

	function goBack() {
		setupService.next("NODE_TYPE");
	}

	function continueToAdmin() {
		error = null;
		if (!nodeName.trim()) {
			error = "Ingresa un nombre para esta caja";
			return;
		}
		if (!nodeToken.trim()) {
			error = "Pega el token de nodo entregado por el administrador Master";
			return;
		}

		setupStore.update((s) => ({
			...s,
			data: {
				...s.data,
				nodeName: nodeName.trim(),
				masterEndpoint: masterEndpoint.trim(),
				nodeToken: nodeToken.trim(),
			},
		}));

		setupService.next("ADMIN");
	}
</script>

<div class="step">
	<header>
		<h1>Conectar a la Master</h1>
		<p>Estos datos te los entrega el administrador de la Master.</p>
	</header>

	<form on:submit|preventDefault={continueToAdmin}>
		<label>
			<span>Direccion del servidor Master</span>
			<input
				type="text"
				bind:value={masterEndpoint}
				placeholder="http://192.168.1.10:3000"
				required
			/>
		</label>

		<label>
			<span>Nombre de esta caja</span>
			<input
				type="text"
				bind:value={nodeName}
				placeholder="Caja 1"
				required
			/>
		</label>

		<label>
			<span>Token de nodo (entregado por el admin)</span>
			<input
				type="text"
				bind:value={nodeToken}
				placeholder="nsk_..."
				required
			/>
		</label>

		{#if error}
			<p class="error">{error}</p>
		{/if}

		<div class="actions">
			<button type="button" class="ghost" on:click={goBack}>Atras</button>
			<button type="submit" class="primary">Continuar</button>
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
