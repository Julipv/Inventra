<script lang="ts">
	import { onMount } from "svelte";
	import { invoke, isTauri } from "@tauri-apps/api/core";
	import { setupRecoveryApi } from "$lib/api/auth";
	import { errorMessage } from "$lib/format";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { HELP } from "$lib/help";

	// onwiped: la empresa anterior se borró y se puede crear la nueva. onrecovered: ya puede entrar.
	let { onwiped, onrecovered }: { onwiped: () => void; onrecovered: () => void } = $props();

	const WORD = "BORRAR";
	let mode = $state<"choose" | "recover" | "wipe">("choose");
	let companyName = $state<string | null>(null);
	let email = $state("");
	let via = $state<"email" | "file" | null>(null);
	let code = $state("");
	let password = $state("");
	let confirmPassword = $state("");
	let word = $state("");
	let busy = $state(false);
	let error = $state<string | null>(null);
	let done = $state<string | null>(null);

	onMount(() => {
		setupRecoveryApi
			.existing()
			.then((e) => (companyName = e.companyName ?? null))
			.catch(() => {});
	});

	async function run(work: () => Promise<void>) {
		busy = true;
		error = null;
		try {
			await work();
		} catch (err) {
			error = errorMessage(err, "No se pudo completar");
		} finally {
			busy = false;
		}
	}

	const sendCode = (event: SubmitEvent) => {
		event.preventDefault();
		return run(async () => {
			via = (await setupRecoveryApi.start(email.trim().toLowerCase())).via;
			code = "";
		});
	};

	const readCode = () =>
		run(async () => {
			code = await invoke<string>("read_recovery_code");
		});

	const finish = (event: SubmitEvent) => {
		event.preventDefault();
		if (password !== confirmPassword) {
			error = "Las contraseñas no coinciden";
			return;
		}
		return run(async () => {
			const { username } = await setupRecoveryApi.finish(code, password);
			done = username;
		});
	};

	const wipe = (event: SubmitEvent) => {
		event.preventDefault();
		return run(async () => {
			await setupRecoveryApi.reset();
			onwiped();
		});
	};
</script>

<section class="grid gap-4 rounded-2xl border border-warning bg-surface-2 p-5">
	<header class="grid gap-1">
		<h2 class="text-lg font-semibold">
			Este computador ya tiene una empresa{companyName ? `: ${companyName}` : ""}
		</h2>
		<p class="text-sm text-fg-muted">
			Quedaron los datos de una instalación anterior. ¿Qué quieres hacer?
		</p>
		<HelpLink href={HELP.recover} />
	</header>

	{#if mode === "choose"}
		<div class="grid gap-3 sm:grid-cols-2">
			<button
				type="button"
				onclick={() => (mode = "recover")}
				class="grid gap-1 rounded-xl border border-border p-4 text-left hover:border-accent"
			>
				<span class="font-medium">Recuperar mi acceso</span>
				<span class="text-sm text-fg-muted"
					>Seguir con esa empresa y sus datos. Te ayudamos con el usuario y la contraseña usando tu
					correo.</span
				>
			</button>
			<button
				type="button"
				onclick={() => (mode = "wipe")}
				class="grid gap-1 rounded-xl border border-border p-4 text-left hover:border-danger"
			>
				<span class="font-medium">Empezar de cero</span>
				<span class="text-sm text-fg-muted"
					>Borrar esa empresa y todos sus datos y crear la nueva con lo que escribiste.</span
				>
			</button>
		</div>
	{:else if mode === "recover"}
		{#if done}
			<Notice tone="success"
				>Listo. Tu usuario es <strong>{done}</strong> y ya puedes entrar con tu contraseña nueva.</Notice
			>
			<div><Button variant="primary" onclick={onrecovered}>Ir a iniciar sesión</Button></div>
		{:else if !via}
			<form class="grid gap-3" onsubmit={sendCode}>
				<Field label="Correo del administrador" hint="El que pusiste al crear la empresa">
					<input
						bind:value={email}
						type="email"
						required
						autocomplete="email"
						disabled={busy}
						class="input"
					/>
				</Field>
				<div class="flex gap-3">
					<Button variant="ghost" disabled={busy} onclick={() => (mode = "choose")}>Atrás</Button>
					<Button type="submit" variant="primary" disabled={busy}
						>{busy ? "Enviando…" : "Enviar código"}</Button
					>
				</div>
			</form>
		{:else}
			<form class="grid gap-3" onsubmit={finish}>
				{#if via === "email"}
					<p class="text-sm">
						Te enviamos un código de 6 números a <strong>{email}</strong> (revisa también el correo
						no deseado). Vence en 15 minutos.
					</p>
				{:else}
					<p class="text-sm">
						Esta empresa no tiene el envío de correos configurado, así que el código quedó
						guardado en este computador. Pulsa el botón y acepta el permiso de Windows para verlo.
					</p>
					{#if isTauri()}<div>
							<Button disabled={busy} onclick={readCode}>Ver el código</Button>
						</div>{/if}
				{/if}
				<Field label="Código">
					<input
						bind:value={code}
						required
						inputmode="numeric"
						pattern="[0-9]{6}"
						maxlength="6"
						disabled={busy}
						class="input tabular-nums"
					/>
				</Field>
				<div class="grid gap-3 sm:grid-cols-2">
					<Field label="Contraseña nueva" hint="Entre 8 y 72 caracteres">
						<input
							bind:value={password}
							type="password"
							required
							minlength="8"
							maxlength="72"
							autocomplete="new-password"
							disabled={busy}
							class="input"
						/>
					</Field>
					<Field label="Confirmar contraseña">
						<input
							bind:value={confirmPassword}
							type="password"
							required
							autocomplete="new-password"
							disabled={busy}
							class="input"
						/>
					</Field>
				</div>
				<div class="flex gap-3">
					<Button variant="ghost" disabled={busy} onclick={() => (via = null)}
						>Pedir otro código</Button
					>
					<Button type="submit" variant="primary" disabled={busy}
						>{busy ? "Guardando…" : "Cambiar contraseña"}</Button
					>
				</div>
			</form>
		{/if}
	{:else}
		<form class="grid gap-3" onsubmit={wipe}>
			<Notice>
				Se borrarán para siempre las ventas, productos, clientes y usuarios de {companyName ??
					"la empresa anterior"}. Antes se guarda un respaldo de seguridad en este computador, por
				si te arrepientes.
			</Notice>
			<Field label={`Escribe ${WORD} para confirmar`}>
				<input
					bind:value={word}
					required
					autocapitalize="characters"
					spellcheck="false"
					disabled={busy}
					class="input"
				/>
			</Field>
			<div class="flex gap-3">
				<Button variant="ghost" disabled={busy} onclick={() => (mode = "choose")}>Atrás</Button>
				<Button type="submit" variant="danger" disabled={busy || word.trim().toUpperCase() !== WORD}>
					{busy ? "Respaldando y borrando…" : "Borrar y crear la nueva"}
				</Button>
			</div>
		</form>
	{/if}

	{#if error}<Notice>{error}</Notice>{/if}
</section>
