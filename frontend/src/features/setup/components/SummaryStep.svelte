<script lang="ts">
	import { goto } from "$app/navigation";
	import { setupStore } from "../stores/setup.store";

	$: state = $setupStore;
	$: role = state.data.nodeRole;
	$: isMaster = role === "MASTER";

	async function finish() {
		if (isMaster) {
			await goto("/dashboard");
		} else {
			await goto("/login");
		}
	}
</script>

<div class="summary">
	<div class="check">
		<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#22c55e" stroke-width="2.5">
			<polyline points="20 6 9 17 4 12" />
		</svg>
	</div>

	<h1>Instalacion completa</h1>

	{#if isMaster}
		<p>
			Empresa <strong>{state.data.companyName || ''}</strong> creada correctamente.
			Ya puedes comenzar a registrar productos y usuarios.
		</p>
	{:else}
		<p>
			Caja <strong>{state.data.nodeName || ''}</strong> configurada.
			Inicia sesion para empezar a operar en modo offline.
		</p>
	{/if}

	<div class="tips">
		<h3>Proximos pasos</h3>
		<ul>
			{#if isMaster}
				<li>Ve a Usuarios y crea los cajeros</li>
				<li>Registra tus productos</li>
				<li>Si tienes varias cajas, registralas en Red</li>
			{:else}
				<li>Verifica tu conexion con la Master en Red</li>
				<li>Las ventas se sincronizaran automaticamente</li>
			{/if}
		</ul>
	</div>

	<button on:click={finish} class="primary">Ir al sistema</button>
</div>

<style>
	.summary {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 18px;
	}

	.check {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 84px;
		height: 84px;
		border-radius: 50%;
		background: rgba(34, 197, 94, 0.15);
		margin-bottom: 6px;
	}

	h1 {
		margin: 0;
		font-size: 1.8rem;
	}

	p {
		margin: 0;
		color: #94a3b8;
		max-width: 480px;
	}

	.tips {
		text-align: left;
		background: rgba(255, 255, 255, 0.03);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 14px;
		padding: 16px 20px;
		margin: 12px 0;
		width: 100%;
	}

	.tips h3 {
		margin: 0 0 10px;
		font-size: 0.95rem;
		color: #cbd5e1;
	}

	.tips ul {
		margin: 0;
		padding-left: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		color: #94a3b8;
	}

	.primary {
		padding: 13px 28px;
		border-radius: 10px;
		background: #22c55e;
		color: white;
		font-weight: 600;
		border: none;
		cursor: pointer;
	}

	.primary:hover {
		background: #16a34a;
	}
</style>
