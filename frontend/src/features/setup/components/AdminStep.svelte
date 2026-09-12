<script lang="ts">
	import { goto } from "$app/navigation";
	import { authApi } from "$lib/api/auth";
	import { setupStore } from "../stores/setup.store";
	import { setupService } from "../services/setup.service";

	let email = "";
	let password = "";
	let error: string | null = null;
	let loading = false;

	async function submit() {
		error = null;
		if (!email || !password) {
			error = "Correo y contrasena son obligatorios";
			return;
		}
		loading = true;
		try {
			await authApi.login({ email: email.trim().toLowerCase(), password });
			setupService.next("SUMMARY");
		} catch (err) {
			error = err instanceof Error ? err.message : "Credenciales invalidas";
		} finally {
			loading = false;
		}
	}

	function goBack() {
		setupService.next("NODE_TYPE");
	}
</script>

<div class="step">
	<header>
		<h1>Inicia sesion</h1>
		<p>Usa las credenciales entregadas por el administrador.</p>
	</header>

	<form on:submit|preventDefault={submit}>
		<label>
			<span>Correo</span>
			<input
				type="email"
				bind:value={email}
				placeholder="admin@miniocio.com"
				required
				disabled={loading}
			/>
		</label>

		<label>
			<span>Contrasena</span>
			<input
				type="password"
				bind:value={password}
				placeholder="********"
				required
				disabled={loading}
			/>
		</label>

		{#if error}
			<p class="error">{error}</p>
		{/if}

		<div class="actions">
			<button type="button" class="ghost" on:click={goBack} disabled={loading}>
				Atras
			</button>
			<button type="submit" class="primary" disabled={loading}>
				{loading ? "Validando..." : "Continuar"}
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
		color: #cbd5e1;
		font-size: 0.9rem;
	}

	input {
		padding: 11px 13px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	input:focus {
		border-color: #22c55e;
	}

	.actions {
		display: flex;
		justify-content: space-between;
		margin-top: 10px;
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
