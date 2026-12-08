<script lang="ts">
	import { onMount } from "svelte";
	import { resolve } from "$app/paths";
	import { X } from "@lucide/svelte";
	import { backupsApi, type BackupStatus } from "$lib/api/backups";
	import { ADMIN_ROLES, hasRole } from "$lib/components/layout/nav";
	import { authStore } from "$lib/stores/auth.store";

	const EVERY_LABEL = {
		off: "desactivado",
		week: "cada semana",
		fortnight: "cada 15 días",
		month: "cada mes",
	};
	// Cerrado una vez por sesión: vuelve a salir al iniciar sesión de nuevo.
	const DISMISS_KEY = "ivystock.backupNotice.closed";
	const short = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" });

	let status = $state<BackupStatus | null>(null);
	let closed = $state(false);
	const isAdmin = $derived(hasRole(ADMIN_ROLES, $authStore.user?.role));
	const last = $derived(
		status?.lastAt ? short.format(new Date(status.lastAt)).replace(".", "") : "ninguno todavía",
	);

	onMount(() => {
		closed = sessionStorage.getItem(DISMISS_KEY) === "1";
		// Sin servidor de respaldos (p. ej. en desarrollo) no se muestra nada.
		backupsApi
			.status()
			.then((s) => (status = s))
			.catch(() => {});
	});

	function close() {
		closed = true;
		sessionStorage.setItem(DISMISS_KEY, "1");
	}
</script>

{#if status?.every === "off"}
	<p
		role="status"
		class="flex flex-wrap items-center gap-x-2 rounded-2xl border border-warning bg-surface-2 px-4 py-2.5 text-sm text-warning"
	>
		<span class="font-medium">El respaldo automático está desactivado.</span>
		<span class="text-fg-muted">Último respaldo: {last}.</span>
		{#if isAdmin}
			<a href={resolve("/backup")} class="font-medium underline underline-offset-2"
				>Actívalo en Administración → Respaldos</a
			>
		{:else}
			<span class="text-fg-muted">Pídele a un administrador que lo active.</span>
		{/if}
	</p>
{:else if status && !closed}
	<p
		role="status"
		class="flex items-center gap-2 rounded-2xl border border-border bg-surface-2 px-4 py-2 text-sm text-fg-muted"
	>
		<span class="flex-1">Respaldo automático: {EVERY_LABEL[status.every]} · último: {last}</span>
		<button
			type="button"
			onclick={close}
			class="rounded-lg p-1 hover:text-fg"
			aria-label="Cerrar aviso de respaldo"><X size={16} /></button
		>
	</p>
{/if}
