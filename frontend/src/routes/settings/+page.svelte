<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { companyStore } from "$lib/stores/company.store";
	import { authStore } from "$lib/stores/auth.store";
	import { themeStore } from "$lib/stores/theme.store";

	let name = "";
	let saving = false;
	let error: string | null = null;
	let success: string | null = null;

	onMount(async () => {
		try {
			const c = await companyStore.load();
			name = c.name;
		} catch {
			// ignore
		}
	});

	async function save() {
		error = null;
		success = null;
		if (name.trim().length < 2) {
			error = "El nombre debe tener al menos 2 caracteres";
			return;
		}
		saving = true;
		try {
			await companyStore.update(name.trim());
			success = "Datos guardados";
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo guardar";
		} finally {
			saving = false;
		}
	}

	async function logout() {
		await authStore.logout();
		await goto("/login");
	}
</script>

<div class="page">
	<header>
		<h1>Configuracion</h1>
		<p>Ajustes de la empresa y la aplicacion</p>
	</header>

	<section class="card">
		<h2>Empresa</h2>
		<form on:submit|preventDefault={save}>
			<label>
				<span>Nombre</span>
				<input type="text" bind:value={name} required disabled={saving} />
			</label>
			{#if error}<p class="error">{error}</p>{/if}
			{#if success}<p class="success">{success}</p>{/if}
			<button class="primary" type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
		</form>
	</section>

	<section class="card">
		<h2>Apariencia</h2>
		<p>Tema actual: <strong>{$themeStore === "dark" ? "Oscuro" : "Claro"}</strong></p>
		<button class="ghost" on:click={() => themeStore.toggle()}>Cambiar tema</button>
	</section>

	<section class="card">
		<h2>Sesion</h2>
		<p>Cerrar sesion en este dispositivo.</p>
		<button class="danger" on:click={logout}>Cerrar sesion</button>
	</section>

	<section class="card">
		<h2>Acerca de</h2>
		<p>Inventra v1.0.0 - Sistema de gestion de inventario y POS</p>
		<p class="muted">Backend: Express + Prisma + PostgreSQL</p>
		<p class="muted">Frontend: SvelteKit + Tauri</p>
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.card {
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 14px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.card h2 {
		margin: 0 0 4px;
		font-size: 1.05rem;
	}

	.card p {
		margin: 0;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 0.85rem;
		color: #94a3b8;
	}

	input {
		padding: 10px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	button {
		padding: 9px 14px;
		border-radius: 10px;
		font-weight: 600;
		border: none;
		cursor: pointer;
		align-self: flex-start;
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

	.danger {
		background: rgba(239, 68, 68, 0.15);
		color: #fca5a5;
	}

	.error {
		color: #ef4444;
	}

	.success {
		color: #22c55e;
	}

	.muted {
		color: #94a3b8;
		font-size: 0.85rem;
	}

	button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
</style>
