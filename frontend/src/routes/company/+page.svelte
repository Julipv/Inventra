<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { companyStore } from "$lib/stores/company.store";
	import { authStore } from "$lib/stores/auth.store";

	$: if ($authStore.status === "unauthenticated") goto("/login");

	let name = "";
	let saving = false;
	let error: string | null = null;
	let success: string | null = null;

	onMount(async () => {
		try {
			const c = await companyStore.load();
			name = c.name;
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cargar la empresa";
		}
	});

	async function save() {
		error = null;
		success = null;
		if (name.trim().length < 2) {
			error = "Nombre requerido";
			return;
		}
		saving = true;
		try {
			await companyStore.update(name.trim());
			success = "Cambios guardados";
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo guardar";
		} finally {
			saving = false;
		}
	}
</script>

<div class="page">
	<header>
		<h1>Mi empresa</h1>
		<p>Datos del negocio</p>
	</header>

	<section class="card">
		<form on:submit|preventDefault={save}>
			<label>
				<span>Nombre de la empresa</span>
				<input type="text" bind:value={name} required disabled={saving} />
			</label>

			{#if $companyStore.current}
				<p class="muted">ID: <code>{$companyStore.current.id}</code></p>
				<p class="muted">Creada: {new Date($companyStore.current.createdAt).toLocaleDateString("es-CO")}</p>
			{/if}

			{#if error}<p class="error">{error}</p>{/if}
			{#if success}<p class="success">{success}</p>{/if}

			<button class="primary" type="submit" disabled={saving}>
				{saving ? "Guardando..." : "Guardar cambios"}
			</button>
		</form>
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
		padding: 22px;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 5px;
		font-size: 0.85rem;
		color: #94a3b8;
	}

	input {
		padding: 11px 13px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	button.primary {
		padding: 11px 16px;
		background: #22c55e;
		color: white;
		border: none;
		border-radius: 10px;
		font-weight: 600;
		cursor: pointer;
		align-self: flex-start;
	}

	button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.muted {
		color: #94a3b8;
		font-size: 0.85rem;
		margin: 0;
	}

	.error {
		color: #ef4444;
	}

	.success {
		color: #22c55e;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 1px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}
</style>
