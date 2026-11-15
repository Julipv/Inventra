<script lang="ts">
	import { errorMessage } from "$lib/format";
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { homeFor } from "$lib/components/layout/nav";
	import LegalFooter from "$features/legal/LegalFooter.svelte";
	import { authStore } from "$lib/stores/auth.store";

	let email = $state("");
	let password = $state("");
	let error = $state<string | null>(null);
	let loading = $state(false);

	$effect(() => {
		if ($authStore.user) goto(resolve(homeFor($authStore.user.role)), { replaceState: true });
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		loading = true;
		try {
			await authStore.login(email.trim(), password);
		} catch (err) {
			error = errorMessage(err, "No se pudo iniciar sesión");
		} finally {
			loading = false;
		}
	}
</script>

<main class="relative isolate grid h-dvh place-items-center overflow-hidden bg-bg p-4">
	<div class="aurora" aria-hidden="true"></div>
	<div class="grid w-full max-w-sm gap-8">
		<header class="grid justify-items-center gap-3 text-center">
			<img src={logo} alt="" class="size-14 object-contain" draggable="false" />
			<div>
				<h1 class="text-3xl font-semibold">Inventra</h1>
				<p class="text-fg-muted">Inicia sesión para abrir la caja</p>
			</div>
		</header>

		<form onsubmit={submit} class="grid gap-4 rounded-lg border border-border bg-surface p-6">
			<Field label="Correo">
				<input bind:value={email} type="email" required autocomplete="email" disabled={loading} class="input" />
			</Field>
			<Field label="Contraseña">
				<input bind:value={password} type="password" required autocomplete="current-password" disabled={loading} class="input" />
			</Field>
			{#if error}
				<Notice>{error}</Notice>
			{/if}
			<Button type="submit" variant="primary" class="mt-2 min-h-12" disabled={loading}>
				{loading ? "Entrando…" : "Entrar"}
			</Button>
		</form>

		<p class="text-center text-sm text-fg-muted">
			Primera vez en este equipo?
			<a href={resolve("/setup")} class="font-medium text-accent underline-offset-4 hover:underline">Configurar instalación</a>
		</p>

		<LegalFooter />
	</div>
</main>
