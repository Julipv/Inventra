<script lang="ts">
	import { onMount } from "svelte";
	import { companyStore } from "$lib/stores/company.store";
	import { healthApi } from "$lib/api";

	let health: { status: string; message: string; diagnostics?: unknown } | null = null;
	let checking = false;
	let error: string | null = null;

	$: company = $companyStore.current;

	onMount(() => companyStore.load());

	async function checkHealth() {
		checking = true;
		error = null;
		try {
			health = await healthApi.check();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo conectar con el servidor";
		} finally {
			checking = false;
		}
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Estado del sistema</h1>
			<p>Diagnostico del backend y la base de datos</p>
		</div>
	</header>

	<section class="card">
		<h2>Empresa</h2>
		{#if company}
			<p><strong>{company.name}</strong></p>
			<p class="muted">Creada: {new Date(company.createdAt).toLocaleDateString("es-CO")}</p>
			<p class="muted">ID: <code>{company.id}</code></p>
		{:else}
			<p class="muted">Cargando...</p>
		{/if}
	</section>

	<section class="card">
		<h2>Backend</h2>
		<button class="primary" on:click={checkHealth} disabled={checking}>
			{checking ? "Verificando..." : "Verificar ahora"}
		</button>

		{#if error}
			<p class="error">⚠ {error}</p>
		{/if}

		{#if health}
			<pre>{JSON.stringify(health, null, 2)}</pre>
		{/if}
	</section>

	<section class="card warning">
		<h2>Respaldo</h2>
		<p>
			Para respaldar la base de datos, ejecuta en el servidor:
		</p>
		<pre>pg_dump -U postgres -d inventra -F c -f backup.dump</pre>
		<p class="muted">Consulta la documentacion del README para instrucciones detalladas.</p>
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
		gap: 10px;
	}

	.card.warning {
		border-color: rgba(245, 158, 11, 0.25);
	}

	.card h2 {
		margin: 0;
		font-size: 1.05rem;
	}

	pre {
		background: rgba(0, 0, 0, 0.3);
		padding: 12px;
		border-radius: 8px;
		font-size: 0.8rem;
		overflow-x: auto;
		margin: 0;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 1px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}

	button.primary {
		padding: 9px 14px;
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
	}

	.error {
		color: #ef4444;
	}
</style>
