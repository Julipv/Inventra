<script lang="ts">
	import { onMount } from "svelte";
	import { mailApi, type MailSecurity } from "$lib/api/mail";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { errorMessage } from "$lib/format";
	import { detectServer } from "./mailServer";

	type Result = { tone: "success" | "danger"; text: string } | null;

	let enabled = $state(false);
	let email = $state("");
	let password = $state("");
	let hasPassword = $state(false);
	// Solo para correos de otros dominios (Opciones avanzadas).
	let host = $state("");
	let port = $state(465);
	let security = $state<MailSecurity>("TLS");

	let loading = $state(true);
	let saving = $state(false);
	let result = $state<Result>(null);
	let testTo = $state("");
	let testing = $state(false);
	let testResult = $state<Result>(null);

	const detected = $derived(detectServer(email));

	onMount(async () => {
		try {
			const saved = await mailApi.settings();
			if (saved) {
				({ enabled, host, port, security, hasPassword } = saved);
				email = saved.username;
			}
		} catch (err) {
			result = { tone: "danger", text: errorMessage(err, "No se pudo cargar la configuración de correo") };
		} finally {
			loading = false;
		}
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = testResult = null;
		try {
			const server = detected ?? { host: host.trim(), port, security };
			const saved = await mailApi.save({
				enabled,
				username: email.trim(),
				host: server.host,
				port: server.port,
				security: server.security,
				password: password.trim() ? password.trim() : undefined,
			});
			({ enabled, host, port, security, hasPassword } = saved);
			password = "";
			result = { tone: "success", text: enabled ? "Listo: el correo quedó activado." : "Guardado. El envío por correo está apagado." };
		} catch (err) {
			result = { tone: "danger", text: errorMessage(err, "No se pudo guardar") };
		} finally {
			saving = false;
		}
	}

	async function sendTest() {
		testing = true;
		testResult = null;
		try {
			const { to } = await mailApi.test(testTo.trim());
			testResult = { tone: "success", text: `Correo de prueba enviado a ${to}. Revisa la bandeja de entrada (y el spam).` };
		} catch (err) {
			testResult = { tone: "danger", text: errorMessage(err, "No se pudo enviar el correo de prueba") };
		} finally {
			testing = false;
		}
	}
</script>

<Panel title="Correo" description="Opcional: enviar el comprobante en PDF al correo del cliente al cobrar">
	{#if loading}
		<p class="text-fg-muted">Cargando…</p>
	{:else}
		<form onsubmit={save} class="grid gap-4">
			<label class="flex items-start gap-3">
				<input bind:checked={enabled} type="checkbox" disabled={saving} class="mt-1" />
				<span class="grid gap-0.5">
					<span class="text-sm font-medium">Enviar comprobantes por correo</span>
					<span class="text-xs text-fg-muted">Al cobrar podrás marcar «Enviar comprobante por correo». Necesita internet.</span>
				</span>
			</label>

			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Correo del negocio" hint={detected ? `Se envía con ${detected.label}` : "Desde aquí salen los comprobantes"}>
					<input
						bind:value={email}
						type="email"
						required={enabled}
						autocomplete="off"
						maxlength="200"
						placeholder="tienda@gmail.com"
						disabled={saving}
						class="input"
					/>
				</Field>
				<Field label="Contraseña de aplicación" hint={hasPassword ? "Ya hay una guardada: déjala vacía para conservarla" : undefined}>
					<input
						bind:value={password}
						type="password"
						autocomplete="new-password"
						maxlength="200"
						placeholder={hasPassword ? "••••••••" : ""}
						disabled={saving}
						class="input"
					/>
				</Field>
			</div>

			<p class="text-xs text-fg-muted">
				No es la contraseña normal del correo. En Gmail se crea en
				<span class="font-mono">myaccount.google.com/apppasswords</span> (pide tener la verificación en dos pasos).
			</p>

			{#if email.includes("@") && !detected}
				<details class="rounded-2xl border border-border px-4 py-3" open={!host}>
					<summary class="cursor-pointer text-sm font-medium">Opciones avanzadas (servidor de tu correo)</summary>
					<div class="mt-3 grid gap-4 sm:grid-cols-[1fr_8rem_10rem]">
						<Field label="Servidor SMTP" hint="Te lo da tu proveedor de correo">
							<input bind:value={host} required={enabled} maxlength="200" placeholder="smtp.mitienda.com" disabled={saving} class="input" />
						</Field>
						<Field label="Puerto">
							<input bind:value={port} type="number" min="1" max="65535" required disabled={saving} class="input" />
						</Field>
						<Field label="Seguridad">
							<select bind:value={security} disabled={saving} class="input">
								<option value="TLS">TLS (465)</option>
								<option value="STARTTLS">STARTTLS (587)</option>
							</select>
						</Field>
					</div>
				</details>
			{/if}

			{#if result}<Notice tone={result.tone}>{result.text}</Notice>{/if}
			<div>
				<Button type="submit" variant="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
			</div>
		</form>

		{#if enabled && hasPassword}
			<div class="mt-6 grid gap-3 border-t border-border pt-5">
				<Field label="Probar el envío" hint="Si lo dejas vacío, la prueba llega al correo del negocio">
					<input bind:value={testTo} type="email" placeholder={email} disabled={testing} class="input" />
				</Field>
				{#if testResult}<Notice tone={testResult.tone}>{testResult.text}</Notice>{/if}
				<div>
					<Button disabled={testing} onclick={sendTest}>{testing ? "Enviando…" : "Enviar correo de prueba"}</Button>
				</div>
			</div>
		{/if}
	{/if}
</Panel>
