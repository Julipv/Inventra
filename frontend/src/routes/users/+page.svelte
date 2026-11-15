<script lang="ts">
	import { onMount } from "svelte";
	import { Pencil, Plus } from "@lucide/svelte";
	import { authApi } from "$lib/api/auth";
	import { usersApi, type CreateUserPayload, type User, type UserRole } from "$lib/api/users";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatDate, ROLE_LABEL, errorMessage } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	const ROLES = Object.keys(ROLE_LABEL) as UserRole[];
	const createFormId = $props.id();
	const resetFormId = `${createFormId}-reset`;
	const emptyUser = (): CreateUserPayload => ({ name: "", username: "", email: "", password: "", role: "CASHIER" });

	let users = $state<User[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	let createOpen = $state(false);
	let newUser = $state(emptyUser());
	// null = crear; con usuario = editar sus datos (nombre, usuario, correo).
	let editing = $state<User | null>(null);
	let resetTarget = $state<User | null>(null);
	let resetOpen = $state(false);
	let newPassword = $state("");
	let formError = $state<string | null>(null);
	let saving = $state(false);

	const me = $derived($authStore.user);
	const isAdmin = $derived(me?.role === "ADMIN");

	async function load() {
		loading = true;
		error = null;
		try {
			users = await usersApi.list();
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar los usuarios");
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function save(action: () => Promise<unknown>, done: () => void) {
		saving = true;
		formError = null;
		try {
			await action();
			done();
		} catch (err) {
			formError = errorMessage(err, "No se pudo guardar");
		} finally {
			saving = false;
		}
	}

	function openForm(user: User | null = null) {
		editing = user;
		newUser = user ? { ...emptyUser(), name: user.name, username: user.username, email: user.email } : emptyUser();
		formError = null;
		createOpen = true;
	}

	function submitForm(event: SubmitEvent) {
		event.preventDefault();
		const data = { name: newUser.name.trim(), username: newUser.username.trim().toLowerCase(), email: newUser.email.trim().toLowerCase() };
		const target = editing;
		save(
			async () => {
				if (target) {
					const updated = await usersApi.update(target.id, data);
					users = users.map((u) => (u.id === updated.id ? updated : u));
				} else {
					users = [...users, await authApi.register({ ...newUser, ...data })];
				}
			},
			() => (createOpen = false),
		);
	}

	function openReset(user: User) {
		resetTarget = user;
		newPassword = "";
		formError = null;
		resetOpen = true;
	}

	function resetPassword(event: SubmitEvent) {
		event.preventDefault();
		const target = resetTarget;
		if (!target) return;
		save(
			() => usersApi.resetPassword(target.id, newPassword),
			() => (resetOpen = false),
		);
	}

	async function update(user: User, action: () => Promise<User>) {
		busyId = user.id;
		actionError = null;
		try {
			const updated = await action();
			users = users.map((u) => (u.id === updated.id ? updated : u));
		} catch (err) {
			actionError = errorMessage(err, "No se pudo actualizar el usuario");
		} finally {
			busyId = null;
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-sm text-fg-muted tabular-nums">{users.length} usuarios en la empresa</p>
		{#if isAdmin}
			<Button variant="primary" onclick={() => openForm()}>
				<Plus size={18} aria-hidden="true" />
				Nuevo usuario
			</Button>
		{/if}
	</div>

	{#if actionError}
		<Notice>{actionError}</Notice>
	{/if}

	<Table label="Usuarios" rows={users.length} {loading} {error} onretry={load} empty="Aún no hay usuarios registrados">
		{#snippet head()}
			<th>Nombre</th>
			<th>Usuario</th>
			<th>Correo</th>
			<th>Rol</th>
			<th>Estado</th>
			<th>Creado</th>
			{#if isAdmin}<th><span class="sr-only">Acciones</span></th>{/if}
		{/snippet}
		{#each users as user (user.id)}
			{@const editable = isAdmin && user.id !== me?.id}
			<tr class={user.isActive ? "" : "text-fg-muted"}>
				<td class="font-medium">{user.name}{user.id === me?.id ? " (tu)" : ""}</td>
				<td class="font-medium text-accent">{user.username}</td>
				<td class="text-fg-muted">{user.email}</td>
				<td class="py-1.5">
					{#if editable}
						<select
							value={user.role}
							disabled={busyId === user.id}
							onchange={async (e) => {
								const select = e.currentTarget;
								await update(user, () => usersApi.update(user.id, { role: select.value as UserRole }));
								// Si el servidor rechaza el cambio, el selector vuelve al rol vigente.
								select.value = users.find((u) => u.id === user.id)?.role ?? user.role;
							}}
							aria-label="Rol de {user.name}"
							class="input w-auto min-w-40"
						>
							{#each ROLES as role (role)}
								<option value={role}>{ROLE_LABEL[role]}</option>
							{/each}
						</select>
					{:else}
						{ROLE_LABEL[user.role]}
					{/if}
				</td>
				<td><Badge tone={user.isActive ? "success" : "neutral"}>{user.isActive ? "Activo" : "Inactivo"}</Badge></td>
				<td class="whitespace-nowrap">{formatDate(user.createdAt)}</td>
				{#if isAdmin}
					<td class="py-1.5 text-right whitespace-nowrap">
						<Button variant="ghost" iconOnly aria-label="Editar datos de {user.name}" title="Editar datos" onclick={() => openForm(user)}>
							<Pencil size={18} aria-hidden="true" />
						</Button>
						<Button variant="ghost" onclick={() => openReset(user)}>Cambiar contraseña</Button>
						{#if editable}
							<Button
								variant="ghost"
								disabled={busyId === user.id}
								onclick={() => update(user, () => (user.isActive ? usersApi.deactivate(user.id) : usersApi.activate(user.id)))}
							>
								{user.isActive ? "Desactivar" : "Activar"}
							</Button>
						{/if}
					</td>
				{/if}
			</tr>
		{/each}
	</Table>
</div>

<Modal bind:open={createOpen} title={editing ? "Editar datos" : "Nuevo usuario"}>
	<form id={createFormId} onsubmit={submitForm} class="grid gap-4">
		<Field label="Nombre">
			<input bind:value={newUser.name} required minlength="2" autocomplete="off" class="input" />
		</Field>
		<Field label="Usuario" hint="Para entrar. De 3 a 30 letras o números, sin espacios (ej.: caja1)">
			<input bind:value={newUser.username} required minlength="3" maxlength="30" pattern="[A-Za-z0-9._\-]+" autocapitalize="off" spellcheck="false" autocomplete="off" class="input" />
		</Field>
		<Field label="Correo" hint="Para recuperar la cuenta">
			<input bind:value={newUser.email} type="email" required autocomplete="off" class="input" />
		</Field>
		{#if !editing}
		<Field label="Contraseña" hint="Entre 8 y 72 caracteres">
			<input bind:value={newUser.password} type="password" required minlength="8" maxlength="72" autocomplete="new-password" class="input" />
		</Field>
		<Field label="Rol">
			<select bind:value={newUser.role} class="input">
				{#each ROLES as role (role)}
					<option value={role}>{ROLE_LABEL[role]}</option>
				{/each}
			</select>
		</Field>
		{/if}
		{#if formError}
			<Notice>{formError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (createOpen = false)}>Cancelar</Button>
		<Button type="submit" form={createFormId} variant="primary" disabled={saving}>
			{saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear usuario"}
		</Button>
	{/snippet}
</Modal>

<Modal bind:open={resetOpen} title="Cambiar contraseña" size="sm">
	<form id={resetFormId} onsubmit={resetPassword} class="grid gap-4">
		<p class="text-fg-muted">{resetTarget?.name} · {resetTarget?.username}</p>
		<Field label="Nueva contraseña" hint="Entre 8 y 72 caracteres">
			<input bind:value={newPassword} type="password" required minlength="8" maxlength="72" autocomplete="new-password" class="input" />
		</Field>
		{#if formError}
			<Notice>{formError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (resetOpen = false)}>Cancelar</Button>
		<Button type="submit" form={resetFormId} variant="primary" disabled={saving}>
			{saving ? "Guardando…" : "Guardar contraseña"}
		</Button>
	{/snippet}
</Modal>
