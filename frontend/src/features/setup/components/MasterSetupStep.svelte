<script lang="ts">
	import { errorMessage } from "$lib/format";
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { authApi } from "$lib/api/auth";
	import { ApiError } from "$lib/api/client";
	import Button from "$lib/components/ui/Button.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import { configService } from "$lib/services/config";
	import { prepareMaster } from "$lib/services/provision";
	import LegalDocuments from "$features/legal/LegalDocuments.svelte";
	import { LEGAL_VERSION, type LegalDocumentId } from "$features/legal/legal";
	import { setupStore } from "../stores/setup.store";
	import ExistingCompany from "./ExistingCompany.svelte";

	let companyName = $state("");
	let adminName = $state("");
	let adminEmail = $state("");
	let adminUsername = $state("");
	let adminPassword = $state("");
	let adminConfirm = $state("");
	let error = $state<string | null>(null);
	let loading = $state(false);
	let preparing = $state(false);
	let alreadyConfigured = $state(false);
	let legalOpen = $state(false);
	let legalDoc = $state<LegalDocumentId>("terminos");

	function showLegal(doc: LegalDocumentId) {
		legalDoc = doc;
		legalOpen = true;
	}

	const markInstalled = () => configService.save({ installed: true, nodeRole: "MASTER" });

	async function connectExisting() {
		markInstalled();
		await goto(resolve("/login"));
	}

	// La empresa anterior se borró: se crea la nueva con los datos que ya están en el formulario.
	function createAfterWipe() {
		alreadyConfigured = false;
		create();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		create();
	}

	async function create() {
		error = null;
		alreadyConfigured = false;
		if (adminPassword !== adminConfirm) {
			error = "Las contraseñas no coinciden";
			return;
		}
		loading = true;
		try {
			preparing = true;
			await prepareMaster().catch((err) => {
				throw new Error(typeof err === "string" ? err : errorMessage(err, "No se pudo preparar la caja principal"));
			});
			preparing = false;
			await authApi.setup({
				company_name: companyName.trim(),
				admin_name: adminName.trim(),
				username: adminUsername.trim().toLowerCase(),
				email: adminEmail.trim().toLowerCase(),
				password: adminPassword,
				acceptTerms: true,
				termsVersion: LEGAL_VERSION,
			});
			markInstalled();
			setupStore.update((s) => ({ ...s, step: "SUMMARY", data: { ...s.data, companyName: companyName.trim() } }));
		} catch (err) {
			alreadyConfigured = err instanceof ApiError && err.status === 409;
			error = alreadyConfigured ? null : errorMessage(err, "No se pudo completar la instalación");
		} finally {
			loading = false;
			preparing = false;
		}
	}
</script>

<div class="grid gap-6">
	<header class="grid gap-1">
		<h1 class="text-2xl font-semibold tracking-tight">Datos de tu negocio</h1>
		<p class="text-fg-muted">Se guardan en este equipo. Podrás cambiarlos después.</p>
	</header>

	<form onsubmit={submit} class="grid gap-4 sm:grid-cols-2">
		<Field label="Nombre de la empresa" class="sm:col-span-2">
			<input bind:value={companyName} required minlength="2" disabled={loading} class="input" />
		</Field>
		<Field label="Tu nombre (administrador)">
			<input bind:value={adminName} required minlength="2" autocomplete="name" disabled={loading} class="input" />
		</Field>
		<Field label="Usuario" hint="Para entrar. De 3 a 30 letras o números, sin espacios (ej.: caja1)">
			<input bind:value={adminUsername} required minlength="3" maxlength="30" pattern="[A-Za-z0-9._\-]+" autocapitalize="off" spellcheck="false" autocomplete="username" disabled={loading} class="input" />
		</Field>
		<Field label="Correo" hint="Para recuperar la cuenta">
			<input bind:value={adminEmail} type="email" required autocomplete="email" disabled={loading} class="input" />
		</Field>
		<Field label="Contraseña" hint="Entre 8 y 72 caracteres">
			<input
				bind:value={adminPassword}
				type="password"
				required
				minlength="8"
				maxlength="72"
				autocomplete="new-password"
				disabled={loading}
				class="input"
			/>
		</Field>
		<Field label="Confirmar contraseña">
			<input bind:value={adminConfirm} type="password" required autocomplete="new-password" disabled={loading} class="input" />
		</Field>

		<label class="flex cursor-pointer items-start gap-3 sm:col-span-2">
			<input type="checkbox" required disabled={loading} class="mt-0.5 size-5 shrink-0 cursor-pointer" />
			<span class="text-sm">
				Acepto los
				<button type="button" onclick={() => showLegal("terminos")} class="cursor-pointer font-medium text-accent underline underline-offset-4">
					Términos y condiciones
				</button>
				y la
				<button type="button" onclick={() => showLegal("privacidad")} class="cursor-pointer font-medium text-accent underline underline-offset-4">
					Política de tratamiento de datos
				</button>
				(versión {LEGAL_VERSION})
			</span>
		</label>

		{#if error}
			<div class="sm:col-span-2"><Notice>{error}</Notice></div>
		{/if}

		<div class="mt-2 flex justify-between gap-3 sm:col-span-2">
			<Button variant="ghost" disabled={loading} onclick={() => setupStore.update((s) => ({ ...s, step: "NODE_TYPE" }))}>Atras</Button>
			<Button type="submit" variant="primary" disabled={loading}>{preparing ? "Preparando base de datos y servidor…" : loading ? "Creando…" : "Crear empresa"}</Button>
		</div>
	</form>

	{#if alreadyConfigured}
		<ExistingCompany onwiped={createAfterWipe} onrecovered={connectExisting} />
	{/if}

	<Modal bind:open={legalOpen} title="Documentos legales" size="lg">
		<LegalDocuments bind:value={legalDoc} />
	</Modal>
</div>
