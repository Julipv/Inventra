<script lang="ts">
	import { onMount } from "svelte";
	import { invoke, isTauri } from "@tauri-apps/api/core";
	import { errorMessage, formatDateTime } from "$lib/format";
	import { healthApi } from "$lib/api";
	import { backupsApi, type AutoBackupSettings, type Backup, type BackupKind } from "$lib/api/backups";
	import Button from "$lib/components/ui/Button.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { configService } from "$lib/services/config";
	import { masterState } from "$lib/services/provision";

	const serverUrl = configService.load().apiBaseUrl;
	const KIND_LABEL: Record<BackupKind, string> = {
		manual: "Hecho a mano",
		auto: "Automático",
		update: "Antes de actualizar",
		restore: "Antes de restaurar",
	};
	const CONFIRM_WORD = "RESTAURAR";
	const EVERY_OPTIONS: { value: AutoBackupSettings["every"]; label: string }[] = [
		{ value: "off", label: "Desactivado" },
		{ value: "week", label: "Cada semana" },
		{ value: "fortnight", label: "Cada 15 días" },
		{ value: "month", label: "Cada mes" },
	];

	let auto = $state<AutoBackupSettings>({ every: "off", keep: 4 });
	let savingAuto = $state(false);
	let autoMessage = $state<string | null>(null);
	let autoError = $state<string | null>(null);

	let healthy = $state(false);
	let checking = $state(false);
	let healthError = $state<string | null>(null);

	let backups = $state<Backup[]>([]);
	const totalSize = $derived(backups.reduce((sum, b) => sum + b.size, 0));
	let loading = $state(true);
	let working = $state(false);
	let error = $state<string | null>(null);
	let message = $state<string | null>(null);
	// "Guardar copia en…" lee el archivo del disco: solo funciona en la caja principal.
	let isMaster = $state(false);

	let toRestore = $state<Backup | null>(null);
	let restoreOpen = $state(false);
	let confirmText = $state("");

	const size = (bytes: number) =>
		bytes >= 1024 * 1024
			? `${(bytes / 1024 / 1024).toFixed(1)} MB`
			: `${Math.max(1, Math.round(bytes / 1024))} KB`;

	async function check() {
		checking = true;
		healthError = null;
		try {
			await healthApi.check();
			healthy = true;
		} catch (err) {
			healthy = false;
			healthError = errorMessage(err, "No se pudo conectar con el servidor");
		} finally {
			checking = false;
		}
	}

	async function load() {
		loading = true;
		try {
			backups = await backupsApi.list();
			error = null;
		} catch (err) {
			error = errorMessage(err, "No se pudieron cargar los respaldos");
		} finally {
			loading = false;
		}
	}

	async function backupNow() {
		working = true;
		error = message = null;
		try {
			const made = await backupsApi.create();
			message = `Respaldo listo (${size(made.size)}). Guarda una copia fuera de este computador, por ejemplo en una memoria USB.`;
			await load();
		} catch (err) {
			error = errorMessage(err, "No se pudo hacer el respaldo");
		} finally {
			working = false;
		}
	}

	async function saveCopy(backup: Backup) {
		error = message = null;
		try {
			const path = await invoke<string | null>("save_backup_copy", { name: backup.name });
			if (path) message = `Copia guardada en ${path}`;
		} catch (err) {
			error = errorMessage(err, "No se pudo guardar la copia");
		}
	}

	async function saveAuto(event: SubmitEvent) {
		event.preventDefault();
		savingAuto = true;
		autoMessage = autoError = null;
		try {
			auto = await backupsApi.saveSettings({ every: auto.every, keep: Number(auto.keep) });
			autoMessage =
				auto.every === "off"
					? "Respaldo automático desactivado."
					: `Listo: ${EVERY_OPTIONS.find((o) => o.value === auto.every)?.label.toLowerCase()}, guardando los últimos ${auto.keep}.`;
			await load();
		} catch (err) {
			autoError = errorMessage(err, "No se pudo guardar");
		} finally {
			savingAuto = false;
		}
	}

	function askRestore(backup: Backup) {
		toRestore = backup;
		confirmText = "";
		restoreOpen = true;
	}

	async function restore() {
		if (!toRestore || confirmText.trim().toUpperCase() !== CONFIRM_WORD) return;
		const chosen = toRestore;
		working = true;
		error = message = null;
		try {
			const { safety } = await backupsApi.restore(chosen.name);
			restoreOpen = false;
			message = `Listo: la información volvió a como estaba el ${formatDateTime(chosen.createdAt)}. Lo que había justo antes quedó guardado en el respaldo "${KIND_LABEL.restore}" del ${formatDateTime(safety.createdAt)}, por si lo necesitas.`;
			await load();
		} catch (err) {
			restoreOpen = false;
			error = errorMessage(err, "No se pudo restaurar el respaldo");
		} finally {
			working = false;
		}
	}

	onMount(() => {
		load();
		backupsApi
			.settings()
			.then((s) => (auto = s))
			.catch(() => {});
		masterState()
			.then((state) => (isMaster = Boolean(state)))
			.catch(() => (isMaster = false));
	});
</script>

<div class="mx-auto grid max-w-3xl gap-6">
	<Panel
		title="Respaldos"
		description="Una copia de toda la información: productos, ventas, clientes, caja y usuarios."
	>
		{#snippet actions()}
			<Button variant="primary" disabled={working} onclick={backupNow}
				>{working ? "Trabajando…" : "Hacer respaldo ahora"}</Button
			>
		{/snippet}
		<div class="grid gap-4">
			<p class="text-sm text-fg-muted">
				Haz un respaldo cuando quieras con el botón de arriba (Ivystock también hace uno solo antes de
				cada actualización). Guarda de vez en cuando una copia fuera de este computador (memoria USB o
				disco externo): si el equipo se daña, esa copia es la que salva tu información.
			</p>
			{#if message}<Notice tone="success">{message}</Notice>{/if}
			{#if error}<Notice>{error}</Notice>{/if}

			{#if loading}
				<p class="text-fg-muted">Cargando respaldos…</p>
			{:else if backups.length === 0 && !error}
				<p class="text-fg-muted">Todavía no hay respaldos. Haz el primero con el botón de arriba.</p>
			{:else if backups.length}
				<ul class="divide-y divide-border rounded-lg border border-border">
					{#each backups as b (b.name)}
						<li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
							<span class="grid">
								<span class="font-medium">{formatDateTime(b.createdAt)}</span>
								<span class="text-sm text-fg-muted"
									>{KIND_LABEL[b.kind]} · {size(b.size)}</span
								>
							</span>
							<span class="flex gap-2">
								{#if isMaster && isTauri()}
									<Button variant="ghost" disabled={working} onclick={() => saveCopy(b)}
										>Guardar copia en…</Button
									>
								{/if}
								<Button variant="ghost" disabled={working} onclick={() => askRestore(b)}
									>Restaurar</Button
								>
							</span>
						</li>
					{/each}
				</ul>
				<p class="text-sm text-fg-muted">
					{backups.length}
					{backups.length === 1 ? "respaldo ocupa" : "respaldos ocupan"} unos {size(totalSize)} en la
					caja principal.
					{#if !isMaster}Para copiar un respaldo a una memoria USB, abre esta pantalla en la caja
						principal.{/if}
				</p>
			{/if}
		</div>
	</Panel>

	<Panel
		title="Respaldo automático"
		description="Ivystock hace el respaldo solo, sin que tengas que acordarte."
	>
		<form class="grid gap-4" onsubmit={saveAuto}>
			<div class="grid gap-4 sm:grid-cols-2">
				<label class="grid gap-1.5">
					<span class="text-sm font-medium text-fg-muted">¿Cada cuánto?</span>
					<select bind:value={auto.every} class="input">
						{#each EVERY_OPTIONS as o (o.value)}
							<option value={o.value}>{o.label}</option>
						{/each}
					</select>
				</label>
				<label class="grid gap-1.5">
					<span class="text-sm font-medium text-fg-muted">¿Cuántos automáticos guardar?</span>
					<input
						bind:value={auto.keep}
						type="number"
						min="1"
						max="30"
						step="1"
						required
						class="input tabular-nums"
						disabled={auto.every === "off"}
					/>
				</label>
			</div>
			<p class="text-sm text-fg-muted">
				Cuando hay más, se borra el automático más viejo para no llenar el disco. Los que haces con el
				botón y los de antes de actualizar o restaurar nunca se borran solos. El computador de la caja
				principal debe estar encendido para que se haga.
			</p>
			{#if autoMessage}<Notice tone="success">{autoMessage}</Notice>{/if}
			{#if autoError}<Notice>{autoError}</Notice>{/if}
			<div>
				<Button type="submit" disabled={savingAuto}>{savingAuto ? "Guardando…" : "Guardar"}</Button>
			</div>
		</form>
	</Panel>

	<Panel title="Estado del servidor" description={serverUrl}>
		{#snippet actions()}
			<Button disabled={checking} onclick={check}
				>{checking ? "Verificando…" : "Verificar ahora"}</Button
			>
		{/snippet}
		{#if healthError}
			<Notice>{healthError}</Notice>
		{:else if healthy}
			<!-- /health responde 503 si la base de datos no contesta, así que llegar aquí implica ambos en línea. -->
			<Notice tone="success">Servidor y base de datos en línea</Notice>
		{:else}
			<p class="text-fg-muted">Revisa que el servidor y la base de datos respondan.</p>
		{/if}
	</Panel>
</div>

<Modal bind:open={restoreOpen} title="¿Restaurar este respaldo?">
	{#if toRestore}
		<div class="grid gap-4">
			<p>
				Toda la información de Ivystock volverá a como estaba el <b
					>{formatDateTime(toRestore.createdAt)}</b
				>. Las ventas, productos y cambios hechos después de esa fecha <b>se reemplazan</b>.
			</p>
			<p class="text-sm text-fg-muted">
				Antes de restaurar se guarda automáticamente un respaldo de cómo está todo ahora, para que
				puedas volver si te equivocaste. Si algo falla, la información queda como estaba. Mientras
				tanto las cajas no podrán vender por unos segundos o minutos.
			</p>
			<label class="grid gap-1.5">
				<span class="text-sm font-medium">Para confirmar, escribe <b>{CONFIRM_WORD}</b></span>
				<input bind:value={confirmText} class="input" autocomplete="off" />
			</label>
		</div>
	{/if}
	{#snippet footer()}
		<Button variant="ghost" disabled={working} onclick={() => (restoreOpen = false)}>Cancelar</Button>
		<Button
			variant="danger"
			disabled={working || confirmText.trim().toUpperCase() !== CONFIRM_WORD}
			onclick={restore}
		>
			{working ? "Restaurando…" : "Sí, restaurar"}
		</Button>
	{/snippet}
</Modal>
