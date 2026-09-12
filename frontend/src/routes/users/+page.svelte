<script lang="ts">
	import { onMount } from "svelte";
	import { usersApi, type CreateUserPayload, type User, type UserRole } from "$lib/api/users";
	import { authApi } from "$lib/api/auth";
	import { authStore } from "$lib/stores/auth.store";

	let users: User[] = [];
	let loading = true;
	let error: string | null = null;

	let showCreate = false;
	let createData: CreateUserPayload = { name: "", email: "", password: "", role: "CASHIER" };
	let creating = false;
	let createError: string | null = null;

	let resetTarget: User | null = null;
	let resetPasswordValue = "";
	let resetting = false;
	let resetError: string | null = null;

	$: currentUser = $authStore.user;
	$: isAdmin = currentUser?.role === "ADMIN";

	const roles: UserRole[] = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA", "WORKER"];

	async function load() {
		loading = true;
		try {
			users = await usersApi.list();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudieron cargar los usuarios";
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function openCreate() {
		createData = { name: "", email: "", password: "", role: "CASHIER" };
		createError = null;
		showCreate = true;
	}

	function isValidEmail(value: string) {
		return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
	}

	async function create() {
		createError = null;
		if (createData.name.trim().length < 2) {
			createError = "Nombre requerido";
			return;
		}
		if (!isValidEmail(createData.email)) {
			createError = "Correo invalido";
			return;
		}
		if (createData.password.length < 8) {
			createError = "La contrasena debe tener al menos 8 caracteres";
			return;
		}
		creating = true;
		try {
			await authApi.register({
				...createData,
				email: createData.email.trim().toLowerCase(),
			});
			showCreate = false;
			await load();
		} catch (err) {
			createError = err instanceof Error ? err.message : "No se pudo crear";
		} finally {
			creating = false;
		}
	}

	async function toggleActive(u: User) {
		try {
			if (u.isActive) {
				await usersApi.deactivate(u.id);
			} else {
				await usersApi.activate(u.id);
			}
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo cambiar el estado";
		}
	}

	async function changeRole(u: User, role: UserRole) {
		try {
			await usersApi.update(u.id, { role });
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : "No se pudo actualizar el rol";
		}
	}

	function openReset(u: User) {
		resetTarget = u;
		resetPasswordValue = "";
		resetError = null;
	}

	async function resetPassword() {
		resetError = null;
		if (resetPasswordValue.length < 8) {
			resetError = "Minimo 8 caracteres";
			return;
		}
		resetting = true;
		try {
			await usersApi.resetPassword(resetTarget!.id, resetPasswordValue);
			resetTarget = null;
		} catch (err) {
			resetError = err instanceof Error ? err.message : "No se pudo resetear";
		} finally {
			resetting = false;
		}
	}

	function formatDate(value: string) {
		return new Date(value).toLocaleDateString("es-CO");
	}
</script>

<div class="page">
	<header>
		<div>
			<h1>Usuarios</h1>
			<p>{users.length} usuarios en la empresa</p>
		</div>
		{#if isAdmin}
			<button class="primary" on:click={openCreate}>+ Nuevo usuario</button>
		{/if}
	</header>

	{#if error}
		<p class="error">{error}</p>
	{/if}

	{#if loading}
		<p class="muted">Cargando...</p>
	{:else}
		<table>
			<thead>
				<tr>
					<th>Nombre</th>
					<th>Correo</th>
					<th>Rol</th>
					<th>Estado</th>
				<th>Creado</th>
				{#if isAdmin}<th></th>{/if}
			</tr>
			</thead>
			<tbody>
				{#each users as u (u.id)}
					<tr>
						<td>{u.name}</td>
						<td>{u.email}</td>
						<td>
							{#if isAdmin && u.id !== currentUser?.id}
								<select value={u.role} on:change={(e) => changeRole(u, e.currentTarget.value as UserRole)}>
									{#each roles as r}
										<option value={r}>{r}</option>
									{/each}
								</select>
							{:else}
								<span class="badge">{u.role}</span>
							{/if}
						</td>
						<td>
							<span class="badge" class:active={u.isActive}>
								{u.isActive ? "Activo" : "Inactivo"}
							</span>
						</td>
						<td>{formatDate(u.createdAt)}</td>
						{#if isAdmin}
							<td class="row-actions">
								<button on:click={() => openReset(u)}>Reset pass</button>
								{#if u.id !== currentUser?.id}
									<button class={u.isActive ? "danger" : ""} on:click={() => toggleActive(u)}>
										{u.isActive ? "Desactivar" : "Activar"}
									</button>
								{/if}
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if showCreate}
		<div class="modal-backdrop" on:click|self={() => (showCreate = false)}>
			<div class="modal">
				<h2>Nuevo usuario</h2>
				<form on:submit|preventDefault={create}>
					<label>
						<span>Nombre</span>
						<input type="text" bind:value={createData.name} required disabled={creating} />
					</label>
					<label>
						<span>Correo</span>
						<input type="email" bind:value={createData.email} required disabled={creating} />
					</label>
					<label>
						<span>Contrasena (min. 8)</span>
						<input type="password" bind:value={createData.password} required disabled={creating} />
					</label>
					<label>
						<span>Rol</span>
						<select bind:value={createData.role} disabled={creating}>
							{#each roles as r}
								<option value={r}>{r}</option>
							{/each}
						</select>
					</label>
					{#if createError}<p class="error">{createError}</p>{/if}
					<div class="actions">
						<button type="button" class="ghost" on:click={() => (showCreate = false)} disabled={creating}>Cancelar</button>
						<button type="submit" class="primary" disabled={creating}>
							{creating ? "Creando..." : "Crear"}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}

	{#if resetTarget}
		<div class="modal-backdrop" on:click|self={() => (resetTarget = null)}>
			<div class="modal">
				<h2>Resetear contrasena</h2>
				<p class="muted">Usuario: {resetTarget.email}</p>
				<form on:submit|preventDefault={resetPassword}>
					<label>
						<span>Nueva contrasena (min. 8)</span>
						<input type="password" bind:value={resetPasswordValue} required disabled={resetting} />
					</label>
					{#if resetError}<p class="error">{resetError}</p>{/if}
					<div class="actions">
						<button type="button" class="ghost" on:click={() => (resetTarget = null)} disabled={resetting}>Cancelar</button>
						<button type="submit" class="primary" disabled={resetting}>
							{resetting ? "Guardando..." : "Resetear"}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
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

	select {
		padding: 6px 10px;
		background: rgba(255, 255, 255, 0.04);
		border: 1px solid rgba(255, 255, 255, 0.08);
		color: inherit;
		border-radius: 8px;
	}

	.badge {
		padding: 3px 8px;
		background: rgba(255, 255, 255, 0.05);
		border-radius: 999px;
		font-size: 0.75rem;
	}

	.badge.active {
		background: rgba(34, 197, 94, 0.15);
		color: #86efac;
	}

	button.primary {
		padding: 9px 16px;
		background: #22c55e;
		color: white;
		border-radius: 10px;
		font-weight: 600;
		border: none;
		cursor: pointer;
	}

	button.ghost {
		padding: 9px 16px;
		background: transparent;
		color: #cbd5e1;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 10px;
		cursor: pointer;
	}

	button.danger {
		background: rgba(239, 68, 68, 0.15);
		color: #fca5a5;
		border: none;
		padding: 6px 10px;
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.85rem;
	}

	.row-actions {
		display: flex;
		gap: 6px;
	}

	.row-actions button {
		padding: 6px 10px;
		font-size: 0.85rem;
		background: rgba(255, 255, 255, 0.05);
		color: #cbd5e1;
		border: none;
		border-radius: 6px;
		cursor: pointer;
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
		width: min(440px, 90vw);
	}

	.modal h2 {
		margin: 0 0 14px;
	}

	.modal form {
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
	.modal select {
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
