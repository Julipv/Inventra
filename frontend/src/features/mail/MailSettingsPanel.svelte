<script lang="ts">
	import { onMount } from "svelte";
	import { mailApi, type MailSecurity, type MailSettingsInput } from "$lib/api/mail";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { errorMessage } from "$lib/format";

	const PRESETS = {
		gmail: { label: "Gmail", host: "smtp.gmail.com", port: 465, security: "TLS" },
		outlook: { label: "Outlook / Hotmail", host: "smtp-mail.outlook.com", port: 587, security: "STARTTLS" },
	} as const;

	let form = $state<MailSettingsInput>({
		enabled: false,
		host: "",
		port: 465,
		security: "TLS",
		username: "",
		fromAddress: "",
		fromName: "",
		autoSend: false,
		password: "",
	});
	let hasPassword = $state(false);
	let loading = $state(true);
	let saving = $state(false);
	let result = $state<{ tone: "success" | "danger"; text: string } | null>(null);
	let testTo = $state("");
	let testing = $state(false);
	let testResult = $state<{ tone: "success" | "danger"; text: string } | null>(null);

	const isGmail = $derived(form.host.trim().toLowerCase() === "smtp.gmail.com");

	onMount(async () => {
		try {
			const saved = await mailApi.settings();
			if (saved) {
				const { hasPassword: stored, ...rest } = saved;
				form = { ...rest, fromName: rest.fromName ?? "", password: "" };
				hasPassword = stored;
				testTo = saved.fromAddress;
			}
		} catch (err) {
			result = { tone: "danger", text: errorMessage(err, "No se pudo cargar la configuración de correo") };
		} finally {
			loading = false;
		}
	});

	function usePreset(preset: (typeof PRESETS)[keyof typeof PRESETS]) {
		form.host = preset.host;
		form.port = preset.port;
		form.security = preset.security as MailSecurity;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		result = null;
		try {
			const saved = await mailApi.save({
				...form,
				fromAddress: form.fromAddress.trim() || form.username.trim(),
				password: form.password?.trim() ? form.password : undefined,
			});
			hasPassword = saved.hasPassword;
			form.password = "";
			form.fromAddress = saved.fromAddress;
			testTo ||= saved.fromAddress;
			result = { tone: "success", text: saved.enabled ? "Correo activado." : "Configuración guardada (correo apagado)." };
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
			testResult = { tone: "success", text: `Correo de prueba enviado a ${to}. Revisa la bandeja (y el spam).` };
		} catch (err) {
			testResult = { tone: "danger", text: errorMessage(err, "No se pudo enviar el correo de prueba") };
		} finally {
			testing = false;
		}
	}
</script>

<Panel title="Correo" description="Opcional: enviar el comprobante en PDF al correo del cliente">
	{#if loading}
		<p class="text-fg-muted">Cargando…</p>
	{:else}
		<form onsubmit={save} class="grid gap-4">
			<label class="flex items-start gap-3">
				<input bind:checked={form.enabled} type="checkbox" disabled={saving} class="mt-1" />
				<span class="grid gap-0.5">
					<span class="text-sm font-medium">Enviar comprobantes por correo</span>
					<span class="text-xs text-fg-muted">Se usa la cuenta de correo del negocio. Necesita internet en la caja principal.</span>
				</span>
			</label>

			<div class="flex flex-wrap items-center gap-2">
				<span class="text-sm text-fg-muted">Rellenar para:</span>
				{#each Object.values(PRESETS) as preset (preset.label)}
					<Button variant="ghost" disabled={saving} onclick={() => usePreset(preset)}>{preset.label}</Button>
				{/each}
			</div>

			<div class="grid gap-4 sm:grid-cols-[1fr_8rem_10rem]">
				<Field label="Servidor SMTP" hint="Por ejemplo smtp.gmail.com">
					<input bind:value={form.host} required={form.enabled} maxlength="200" disabled={saving} class="input" />
				</Field>
				<Field label="Puerto">
					<input bind:value={form.port} type="number" min="1" max="65535" required disabled={saving} class="input" />
				</Field>
				<Field label="Seguridad">
					<select bind:value={form.security} disabled={saving} class="input">
						<option value="TLS">TLS (465)</option>
						<option value="STARTTLS">STARTTLS (587)</option>
					</select>
				</Field>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Usuario (correo de la cuenta)">
					<input bind:value={form.username} required={form.enabled} autocomplete="off" maxlength="200" disabled={saving} class="input" />
				</Field>
				<Field
					label={isGmail ? "Contraseña de aplicación" : "Contraseña"}
					hint={hasPassword ? "Hay una guardada: déjala vacía para conservarla" : undefined}
				>
					<input
						bind:value={form.password}
						type="password"
						autocomplete="new-password"
						maxlength="200"
						placeholder={hasPassword ? "••••••••" : ""}
						disabled={saving}
						class="input"
					/>
				</Field>
				<Field label="Correo remitente" hint="Si lo dejas vacío, se usa el usuario">
					<input bind:value={form.fromAddress} type="email" maxlength="200" disabled={saving} class="input" />
				</Field>
				<Field label="Nombre del remitente (opcional)" hint="Por ejemplo el nombre de la tienda">
					<input bind:value={form.fromName} maxlength="120" disabled={saving} class="input" />
				</Field>
			</div>

			{#if isGmail}
				<p class="rounded-2xl border border-border bg-surface-2 px-4 py-3 text-sm">
					Gmail no acepta la contraseña normal de la cuenta. Activa la <b>verificación en dos pasos</b> y crea una
					<b>contraseña de aplicación</b> en <span class="font-mono">myaccount.google.com/apppasswords</span>; pega aquí las 16 letras
					que te muestra.
				</p>
			{:else}
				<p class="text-xs text-fg-muted">
					Con Gmail y Outlook se usa una contraseña de aplicación (requiere verificación en dos pasos), no la contraseña normal.
				</p>
			{/if}

			<label class="flex items-start gap-3">
				<input bind:checked={form.autoSend} type="checkbox" disabled={saving} class="mt-1" />
				<span class="grid gap-0.5">
					<span class="text-sm font-medium">Enviar automáticamente al cliente si tiene correo</span>
					<span class="text-xs text-fg-muted">Al registrar una venta con un cliente que tenga correo, se le envía el comprobante.</span>
				</span>
			</label>

			{#if result}<Notice tone={result.tone}>{result.text}</Notice>{/if}
			<div>
				<Button type="submit" variant="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar correo"}</Button>
			</div>
		</form>

		{#if form.enabled && hasPassword}
			<div class="mt-6 grid gap-3 border-t border-border pt-5">
				<Field label="Enviar un correo de prueba a" hint="Usa la configuración guardada">
					<input bind:value={testTo} type="email" disabled={testing} class="input" />
				</Field>
				{#if testResult}<Notice tone={testResult.tone}>{testResult.text}</Notice>{/if}
				<div>
					<Button disabled={testing || !testTo.trim()} onclick={sendTest}>{testing ? "Enviando…" : "Enviar correo de prueba"}</Button>
				</div>
			</div>
		{/if}
	{/if}
</Panel>
