<script lang="ts">
	import { goto } from "$app/navigation";
	import { authApi } from "$lib/api/auth";
	import { ApiError } from "$lib/api/client";
	import { configService } from "$lib/services/config";
	import { setupStore } from "../stores/setup.store";
	import { setupService } from "../services/setup.service";

	let companyName = "";
	let adminName = "";
	let adminEmail = "";
	let adminPassword = "";
	let adminConfirm = "";
	let error: string | null = null;
	let loading = false;
	let alreadyConfigured = false;

	function isValidEmail(value: string) {
		return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
	}

	function markInstalled() {
		configService.save({ installed: true, nodeRole: "MASTER" });
	}

	async function connectExisting() {
		markInstalled();
		await goto("/login");
	}

	async function submit() {
		error = null;
		alreadyConfigured = false;

		if (companyName.trim().length < 2) {
			error = "El nombre de la empresa debe tener al menos 2 caracteres";
			return;
		}
		if (adminName.trim().length < 2) {
			error = "El nombre del administrador es obligatorio";
			return;
		}
		if (!isValidEmail(adminEmail)) {
			error = "Correo electronico invalido";
			return;
		}
		if (adminPassword.length < 8) {
			error = "La contrasena debe tener minimo 8 caracteres";
			return;
		}
		if (adminPassword !== adminConfirm) {
			error = "Las contrasenas no coinciden";
			return;
		}

		loading = true;
		try {
			await authApi.setup({
				company_name: companyName.trim(),
				admin_name: adminName.trim(),
				email: adminEmail.trim().toLowerCase(),
				password: adminPassword,
			});
			markInstalled();

			setupStore.update((s) => ({
				...s,
				data: { ...s.data, companyName: companyName.trim() },
			}));

			setupService.next("SUMMARY");
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo completar la instalacion";
			alreadyConfigured = err instanceof ApiError && err.status === 409;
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
		<h1>Configura tu empresa</h1>
		<p>Estos datos se guardaran localmente. Podras cambiarlos despues.</p>
	</header>

	<form on:submit|preventDefault={submit}>
		<label>
			<span>Nombre de la empresa</span>
			<input
				type="text"
				bind:value={companyName}
				placeholder="Mi Negocio S.A.S"
				required
				disabled={loading}
			/>
		</label>

		<label>
			<span>Tu nombre (administrador)</span>
			<input
				type="text"
				bind:value={adminName}
				placeholder="Juan Perez"
				required
				disabled={loading}
			/>
		</label>

		<label>
			<span>Correo</span>
			<input
				type="email"
				bind:value={adminEmail}
				placeholder="admin@miniocio.com"
				required
				disabled={loading}
			/>
		</label>

		<div class="row">
			<label>
				<span>Contrasena (min. 8)</span>
				<input
					type="password"
					bind:value={adminPassword}
					placeholder="********"
					required
					disabled={loading}
				/>
			</label>
			<label>
				<span>Confirmar</span>
				<input
					type="password"
					bind:value={adminConfirm}
					placeholder="********"
					required
					disabled={loading}
				/>
			</label>
		</div>

		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}

		{#if alreadyConfigured}
			<button type="button" class="ghost" on:click={connectExisting}>
				Conectar a la empresa existente
			</button>
		{/if}

		<div class="actions">
			<button type="button" class="ghost" on:click={goBack} disabled={loading}>
				Atras
			</button>
			<button type="submit" class="primary" disabled={loading}>
				{loading ? "Creando..." : "Crear e iniciar"}
			</button>
		</div>
	</form>
</div>

<style>
	.step {
		display: flex;
		flex-direction: column;
		gap: 24px;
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
		font-size: 0.9rem;
		color: var(--text-secondary, #cbd5e1);
	}

	input {
		padding: 11px 13px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
		font-size: 0.95rem;
		outline: none;
		transition: border-color 0.15s;
	}

	input:focus {
		border-color: #22c55e;
	}

	.row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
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

	button.primary {
		background: #22c55e;
		color: white;
	}

	button.primary:hover:not(:disabled) {
		background: #16a34a;
	}

	button.ghost {
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
	}

	button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.error {
		color: #ef4444;
		margin: 0;
		font-size: 0.9rem;
	}
</style>
