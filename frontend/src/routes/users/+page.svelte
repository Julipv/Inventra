<script lang="ts">
	import { onMount } from "svelte";
	import { Plus } from "@lucide/svelte";
	import { authApi } from "$lib/api/auth";
	import { usersApi, type CreateUserPayload, type User, type UserRole } from "$lib/api/users";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatDate, ROLE_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	const ROLES = Object.keys(ROLE_LABEL) as UserRole[];
	const createFormId = $props.id();
	const resetFormId = `${createFormId}-reset`;
	const emptyUser = (): CreateUserPayload => ({ name: "", email: "", password: "", role: "CASHIER" });

	let users = $state<User[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	let createOpen = $state(false);
	let newUser = $state(emptyUser());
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
			error = err instanceof Error ? err.message : "No se pudieron cargar los usuarios";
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
			formError = err instanceof Error ? err.message : "No se pudo guardar";
		} finally {
			saving = false;
		}
	}

	function openCreate() {
		newUser = emptyUser();
		formError = null;
		createOpen = true;
	}

	function create(event: SubmitEvent) {
		event.preventDefault();
		save(
			async () => {
				const created = await authApi.register({ ...newUser, name: newUser.name.trim(), email: newUser.email.trim().toLowerCase() });
				users = [...users, created];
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
			actionError = err instanceof Error ? err.message : "No se pudo actualizar el usuario";
		} finally {
			busyId = null;
		}
	}
</script>

<div class="flex h-full min-h-0 flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-sm text-fg-muted tabular-nums">{users.length} usuarios en la empresa</p>
		{#if isAdmin}
			<Button variant="primary" onclick={openCreate}>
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
				<td>{user.email}</td>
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

<Modal bind:open={createOpen} title="Nuevo usuario">
	<form id={createFormId} onsubmit={create} class="grid gap-4">
		<Field label="Nombre">
			<input bind:value={newUser.name} required minlength="2" autocomplete="off" class="input" />
		</Field>
		<Field label="Correo">
			<input bind:value={newUser.email} type="email" required autocomplete="off" class="input" />
		</Field>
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
		{#if formError}
			<Notice>{formError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (createOpen = false)}>Cancelar</Button>
		<Button type="submit" form={createFormId} variant="primary" disabled={saving}>
			{saving ? "Creando…" : "Crear usuario"}
		</Button>
	{/snippet}
</Modal>

<Modal bind:open={resetOpen} title="Cambiar contraseña" size="sm">
	<form id={resetFormId} onsubmit={resetPassword} class="grid gap-4">
		<p class="text-fg-muted">{resetTarget?.name} · {resetTarget?.email}</p>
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
