<script lang="ts">
	import { onMount } from "svelte";
	import { networkApi, type NodeRole, type NodeWithToken, type SyncQueueEntry } from "$lib/api/network";
	import { networkStore } from "$lib/stores/network.store";

	let showForm = false;
	let formData: { name: string; role: NodeRole; endpoint: string } = { name: "", role: "SECONDARY", endpoint: "" };
	let formError: string | null = null;
	let creating = false;

	let lastToken: { nodeName: string; token: string } | null = null;

	let pending: SyncQueueEntry[] = [];
	let pendingLoading = false;

	$: nodes = $networkStore.nodes;
	$: canManage = true;

	async function load() {
		await networkStore.load();
		await loadPending();
	}

	async function loadPending() {
		pendingLoading = true;
		try {
			pending = await networkApi.pendingSync();
		} catch {
			pending = [];
		} finally {
			pendingLoading = false;
		}
	}

	onMount(load);

	function openCreate() {
		formData = { name: "", role: "SECONDARY", endpoint: "" };
		formError = null;
		showForm = true;
	}

	async function create() {
		formError = null;
		if (formData.name.trim().length < 2) {
			formError = "Nombre obligatorio";
			return;
		}
		creating = true;
		try {
			const created: NodeWithToken = await networkApi.registerNode(formData);
			networkStore.upsert({ ...created, tokenHash: null } as never);
			lastToken = { nodeName: created.name, token: created.token };
			showForm = false;
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo registrar el nodo";
		} finally {
			creating = false;
		}
	}

	async function rotate(n: { id: string; name: string }) {
		if (!confirm(`Rotar token de ${n.name}? El token actual dejara de funcionar.`)) return;
		try {
			const updated = await networkApi.rotateToken(n.id);
			lastToken = { nodeName: updated.name, token: updated.token };
			networkStore.upsert({ ...updated, tokenHash: null } as never);
		} catch (err) {
			formError = err instanceof Error ? err.message : "No se pudo rotar";
		}
	}

	async function processQueue() {
		try {
			await networkApi.processSync();
			await loadPending();
		} catch {
			// ignore
		}
	}

	function formatDate(value: string | null) {
		if (!value) return "Nunca";
		return new Date(value).toLocaleString("es-CO");
	}

	function copyToken() {
		if (!lastToken) return;
		navigator.clipboard?.writeText(lastToken.token);
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Red de nodos</h1>
			<p>Cajas Master y Secundarias sincronizadas</p>
		</div>
		{#if canManage}
			<button class="primary" on:click={openCreate}>+ Registrar nodo</button>
		{/if}
	</header>

	<section>
		<h2>Nodos</h2>
		{#if nodes.length === 0}
			<p class="muted">No hay nodos registrados</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>Nombre</th>
						<th>Rol</th>
						<th>Endpoint</th>
						<th>Estado</th>
				<th>Ultima conexion</th>
				{#if canManage}<th></th>{/if}
			</tr>
				</thead>
				<tbody>
					{#each nodes as n (n.id)}
						<tr>
							<td><strong>{n.name}</strong></td>
							<td><span class="badge" class:master={n.role === "MASTER"}>{n.role}</span></td>
							<td><code>{n.endpoint || "—"}</code></td>
							<td>
								<span class="dot" class:online={n.status === "ONLINE"} class:offline={n.status === "OFFLINE"}></span>
								{n.status}
							</td>
							<td>{formatDate(n.lastSeenAt)}</td>
							{#if canManage}
								<td>
									<button on:click={() => rotate(n)}>Rotar token</button>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<section>
		<header class="section-head">
			<h2>Cola de sincronizacion</h2>
			<button class="ghost" on:click={processQueue} disabled={pendingLoading}>
				{pendingLoading ? "Procesando..." : "Procesar ahora"}
			</button>
		</header>
		{#if pending.length === 0}
			<p class="muted">Sin entradas pendientes</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>Fecha</th>
						<th>Evento</th>
						<th>Entidad</th>
						<th>Intentos</th>
						<th>Estado</th>
					</tr>
				</thead>
				<tbody>
					{#each pending as e (e.id)}
						<tr>
							<td>{formatDate(e.createdAt)}</td>
							<td>{e.eventType}</td>
							<td>{e.entityType}</td>
							<td>{e.attempts}</td>
							<td><span class="badge">{e.status}</span></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	{#if showForm}
		<div class="modal-backdrop" on:click|self={() => (showForm = false)}>
			<div class="modal">
				<h2>Registrar nodo</h2>
				<form on:submit|preventDefault={create}>
					<label>
						<span>Nombre</span>
						<input type="text" bind:value={formData.name} required disabled={creating} />
					</label>
					<label>
						<span>Rol</span>
						<select bind:value={formData.role} disabled={creating}>
							<option value="MASTER">MASTER</option>
							<option value="SECONDARY">SECONDARY</option>
						</select>
					</label>
					<label>
						<span>Endpoint (opcional)</span>
						<input type="text" bind:value={formData.endpoint} placeholder="http://192.168.1.20:3000" disabled={creating} />
					</label>
					{#if formError}<p class="error">{formError}</p>{/if}
					<div class="actions">
						<button type="button" class="ghost" on:click={() => (showForm = false)} disabled={creating}>Cancelar</button>
						<button type="submit" class="primary" disabled={creating}>
							{creating ? "Creando..." : "Registrar"}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if lastToken}
		<div class="modal-backdrop" on:click|self={() => (lastToken = null)}>
			<div class="modal">
				<h2>Token del nodo {lastToken.nodeName}</h2>
				<p class="warning">
					Copia este token. <strong>No se mostrara de nuevo</strong>. Guardalo en la configuracion
					de la caja secundaria.
				</p>
				<div class="token-box">
					<code>{lastToken.token}</code>
					<button on:click={copyToken}>Copiar</button>
				</div>
				<button class="primary" on:click={() => (lastToken = null)}>Listo</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 22px;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
	}

	header h1 {
		margin: 0;
		font-size: 1.7rem;
	}

	header p {
		margin: 4px 0 0;
		color: #94a3b8;
	}

	.section-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	section h2 {
		margin: 0 0 12px;
		font-size: 1.05rem;
		color: #cbd5e1;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.06);
		border-radius: 12px;
		overflow: hidden;
	}

	th,
	td {
		text-align: left;
		padding: 12px 14px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.04);
	}

	th {
		font-size: 0.78rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: #94a3b8;
	}

	code {
		background: rgba(255, 255, 255, 0.05);
		padding: 2px 6px;
		border-radius: 4px;
		font-size: 0.85rem;
	}

	.badge {
		padding: 3px 8px;
		background: rgba(255, 255, 255, 0.05);
		border-radius: 999px;
		font-size: 0.75rem;
	}

	.badge.master {
		background: rgba(168, 85, 247, 0.18);
		color: #d8b4fe;
	}

	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #64748b;
		margin-right: 6px;
	}

	.dot.online {
		background: #22c55e;
		box-shadow: 0 0 8px #22c55e;
	}

	.dot.offline {
		background: #ef4444;
	}

	button {
		padding: 9px 14px;
		border-radius: 10px;
		font-weight: 600;
		border: none;
		cursor: pointer;
	}

	button.primary {
		background: #22c55e;
		color: white;
	}

	button.ghost {
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
	}

	table button {
		padding: 6px 10px;
		background: rgba(255, 255, 255, 0.05);
		color: #cbd5e1;
		font-size: 0.85rem;
	}

	.muted {
		color: #94a3b8;
	}

	.error {
		color: #ef4444;
	}

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.55);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
	}

	.modal {
		background: var(--surface, #18181b);
		border: 1px solid rgba(255, 255, 255, 0.08);
		border-radius: 18px;
		padding: 26px;
		width: min(520px, 92vw);
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.modal h2 {
		margin: 0;
	}

	.warning {
		background: rgba(245, 158, 11, 0.1);
		border: 1px solid rgba(245, 158, 11, 0.25);
		color: #fbbf24;
		padding: 10px 14px;
		border-radius: 10px;
		margin: 0;
		font-size: 0.9rem;
	}

	.token-box {
		display: flex;
		gap: 8px;
		align-items: center;
		background: rgba(0, 0, 0, 0.3);
		padding: 10px;
		border-radius: 8px;
	}

	.token-box code {
		flex: 1;
		font-size: 0.8rem;
		word-break: break-all;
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

	input,
	select {
		padding: 10px 12px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}

	button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
</style>
