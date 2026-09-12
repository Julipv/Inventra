<script lang="ts">
	import { goto } from "$app/navigation";
	import { authStore } from "$lib/stores/auth.store";

	let email = "";
	let password = "";
	let error: string | null = null;
	let loading = false;

	$: if ($authStore.status === "authenticated") {
		goto("/dashboard", { replaceState: true });
	}

	async function submit() {
		error = null;
		if (!email || !password) {
			error = "Ingresa correo y contrasena";
			return;
		}
		loading = true;
		try {
			await authStore.login(email, password);
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo iniciar sesion";
		} finally {
			loading = false;
		}
	}
</script>

<div class="login">
	<form on:submit|preventDefault={submit}>
		<header>
			<h1>Inventra</h1>
			<p>Sistema de gestion de inventario</p>
		</header>

		<label>
			<span>Correo</span>
			<input
				type="email"
				bind:value={email}
				placeholder="admin@miniocio.com"
				autocomplete="email"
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
				autocomplete="current-password"
				required
				disabled={loading}
			/>
		</label>

		{#if error}
			<p class="error">{error}</p>
		{/if}

		<button type="submit" class="primary" disabled={loading}>
			{loading ? "Entrando..." : "Entrar"}
		</button>

		<p class="hint">
			Primera vez? <a href="/setup">Configura esta instalacion</a>
		</p>
	</form>
</div>

<style>
	.login {
		width: 100%;
		height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--background);
	}

	form {
		width: min(380px, 90vw);
		padding: 36px 30px;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 18px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35);
	}

	header {
		text-align: center;
		margin-bottom: 18px;
	}

	header h1 {
		margin: 0;
		font-size: 1.8rem;
	}

	header p {
		margin: 6px 0 0;
		color: #94a3b8;
		font-size: 0.9rem;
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

	.primary {
		padding: 12px;
		border-radius: 10px;
		background: #22c55e;
		color: white;
		font-weight: 600;
		border: none;
		cursor: pointer;
		margin-top: 6px;
	}

	.primary:hover:not(:disabled) {
		background: #16a34a;
	}

	.primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.error {
		color: #ef4444;
		margin: 0;
		font-size: 0.9rem;
	}

	.hint {
		text-align: center;
		font-size: 0.85rem;
		color: #94a3b8;
		margin: 4px 0 0;
	}

	.hint a {
		color: #22c55e;
		font-weight: 600;
	}
</style>
