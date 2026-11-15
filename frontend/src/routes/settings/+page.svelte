<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { LogOut, Moon, Sun } from "@lucide/svelte";
	import { LEGAL_VERSION } from "$features/legal/legal";
	import { reachServer } from "$lib/api";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { configService } from "$lib/services/config";
	import { authStore } from "$lib/stores/auth.store";
	import { themeStore } from "$lib/stores/theme.store";

	type Result = { tone: "success" | "danger"; text: string } | null;

	const config = configService.load();
	const THEMES = [
		{ id: "light", label: "Claro", icon: Sun },
		{ id: "dark", label: "Oscuro", icon: Moon },
	] as const;

	let currentPassword = $state("");
	let newPassword = $state("");
	let confirmPassword = $state("");
	let passwordBusy = $state(false);
	let passwordResult = $state<Result>(null);

	let serverUrl = $state(config.apiBaseUrl);
	let serverBusy = $state(false);
	let serverResult = $state<Result>(null);

	const failure = (err: unknown, fallback: string): Result => ({
		tone: "danger",
		text: err instanceof Error ? err.message : fallback,
	});

	async function changePassword(event: SubmitEvent) {
		event.preventDefault();
		if (newPassword !== confirmPassword) {
			passwordResult = { tone: "danger", text: "La confirmacion no coincide con la nueva contrasena" };
			return;
		}
		passwordBusy = true;
		passwordResult = null;
		try {
			await authStore.changePassword(currentPassword, newPassword);
			currentPassword = newPassword = confirmPassword = "";
			passwordResult = { tone: "success", text: "Contrasena actualizada. Las demas sesiones se cerraron." };
		} catch (err) {
			passwordResult = failure(err, "No se pudo cambiar la contrasena");
		} finally {
			passwordBusy = false;
		}
	}

	async function saveServer(event: SubmitEvent) {
		event.preventDefault();
		serverBusy = true;
		serverResult = null;
		try {
			serverUrl = configService.save({ apiBaseUrl: await reachServer(serverUrl) }).apiBaseUrl;
			serverResult = { tone: "success", text: "Servidor guardado" };
		} catch (err) {
			serverResult = failure(err, "No se pudo guardar el servidor");
		} finally {
			serverBusy = false;
		}
	}

	async function logout() {
		await authStore.logout();
		goto(resolve("/login"));
	}
</script>

<div class="mx-auto grid max-w-2xl gap-6">
	<Panel title="Apariencia" description="Se guarda en esta caja">
		<div role="radiogroup" aria-label="Tema" class="grid max-w-xs grid-cols-2 gap-2">
			{#each THEMES as theme (theme.id)}
				{@const Icon = theme.icon}
				<label
					class="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 font-medium transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus {$themeStore ===
					theme.id
						? 'border-accent bg-surface-2 text-fg'
						: 'border-border text-fg-muted hover:bg-surface-2 hover:text-fg'}"
				>
					<input
						type="radio"
						name="theme"
						class="sr-only"
						checked={$themeStore === theme.id}
						onchange={() => $themeStore !== theme.id && themeStore.toggle()}
					/>
					<Icon size={18} aria-hidden="true" />
					{theme.label}
				</label>
			{/each}
		</div>
	</Panel>

	<Panel title="Cambiar mi contrasena">
		<form onsubmit={changePassword} class="grid gap-4">
			<Field label="Contrasena actual">
				<input bind:value={currentPassword} type="password" required autocomplete="current-password" class="input" />
			</Field>
			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Nueva contrasena" hint="Entre 8 y 72 caracteres">
					<input bind:value={newPassword} type="password" required minlength="8" maxlength="72" autocomplete="new-password" class="input" />
				</Field>
				<Field label="Confirmar nueva contrasena">
					<input bind:value={confirmPassword} type="password" required autocomplete="new-password" class="input" />
				</Field>
			</div>
			{#if passwordResult}
				<Notice tone={passwordResult.tone}>{passwordResult.text}</Notice>
			{/if}
			<div>
				<Button type="submit" variant="primary" disabled={passwordBusy}>
					{passwordBusy ? "Guardando…" : "Cambiar contrasena"}
				</Button>
			</div>
		</form>
	</Panel>

	<Panel title="Servidor" description="Se prueba la conexion antes de guardar la direccion">
		<form onsubmit={saveServer} class="grid gap-4">
			<Field label="Direccion del servidor" hint="Por ejemplo http://192.168.1.10:3000">
				<input bind:value={serverUrl} type="url" required class="input" />
			</Field>
			{#if serverResult}
				<Notice tone={serverResult.tone}>{serverResult.text}</Notice>
			{/if}
			<div>
				<Button type="submit" disabled={serverBusy}>{serverBusy ? "Probando…" : "Probar y guardar"}</Button>
			</div>
		</form>
	</Panel>

	<Panel title="Legal" description="Versión {LEGAL_VERSION}">
		<a href={resolve("/legal")} class="font-medium text-accent underline-offset-4 hover:underline">
			Ver términos, licencia y privacidad
		</a>
	</Panel>

	<Panel title="Sesion" description="Inventra {config.version}">
		<Button variant="danger" onclick={logout}>
			<LogOut size={18} aria-hidden="true" />
			Cerrar sesion
		</Button>
	</Panel>
</div>
