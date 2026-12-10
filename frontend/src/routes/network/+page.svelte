<script lang="ts">
	import { onMount } from "svelte";
	import { Copy, Plus, RefreshCw } from "@lucide/svelte";
	import { networkApi, type Node, type NodeRole, type NodeWithToken, type SyncQueueEntry } from "$lib/api/network";
	import Badge from "$lib/components/ui/Badge.svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import ConfirmDialog from "$lib/components/ui/ConfirmDialog.svelte";
	import Field from "$lib/components/ui/Field.svelte";
	import Modal from "$lib/components/ui/Modal.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { HELP } from "$lib/help";
	import Panel from "$lib/components/ui/Panel.svelte";
	import PublicNetworkNotice from "$lib/components/PublicNetworkNotice.svelte";
	import Table from "$lib/components/ui/Table.svelte";
	import { formatDateTime, PAYMENT_LABEL, STATUS_BADGE, SYNC_ENTITY_LABEL, SYNC_EVENT_LABEL, errorMessage } from "$lib/format";
	import { configService } from "$lib/services/config";
	import { changeMasterPorts, masterState, type MasterState } from "$lib/services/provision";
	import { authStore } from "$lib/stores/auth.store";
	import { networkStore } from "$lib/stores/network.store";
	import { queueStore } from "$features/offline/queue.store";
	import Discrepancies from "$features/offline/Discrepancies.svelte";
	import type { QueuedSale } from "$features/offline/queue";

	const ROLE_NAME: Record<NodeRole, string> = { MASTER: "Principal", SECONDARY: "Secundaria" };
	const formId = $props.id();
	const isSecondary = configService.load().nodeRole === "SECONDARY";

	let syncQueue = $state<SyncQueueEntry[]>([]);
	let syncLoading = $state(true);
	let syncError = $state<string | null>(null);
	let processing = $state(false);
	let notice = $state<string | null>(null);

	let registerOpen = $state(false);
	let form = $state<{ name: string; role: NodeRole; endpoint: string }>({ name: "", role: "SECONDARY", endpoint: "" });
	let formError = $state<string | null>(null);
	let registering = $state(false);
	let issued = $state<{ nodeName: string; token: string } | null>(null);
	let tokenOpen = $state(false);
	let copied = $state(false);
	let copyFailed = $state(false);
	let rotating = $state<Node | null>(null);
	let discarding = $state<QueuedSale | null>(null);

	// Esta caja (principal instalada): puertos en uso y cambio manual, solo para administradores.
	const isAdmin = $derived($authStore.user?.role === "ADMIN");
	let master = $state<MasterState | null>(null);
	let portsOpen = $state(false);
	let portsForm = $state({ api: 0, db: 0 });
	let portsError = $state<string | null>(null);
	let portsSaving = $state(false);
	let portsDone = $state<string | null>(null);
	let portsConfirm = $state(false);

	function openPorts() {
		if (!master) return;
		portsForm = { api: master.apiPort, db: master.pgPort ?? 0 };
		portsError = null;
		portsOpen = true;
	}

	async function savePorts(event: SubmitEvent) {
		event.preventDefault();
		portsSaving = true;
		portsError = null;
		try {
			master = await changeMasterPorts(Number(portsForm.api), Number(portsForm.db));
			portsOpen = false;
			portsDone = `Listo: el servidor quedó en el puerto ${master.apiPort}. Las otras cajas lo encuentran solas.`;
		} catch (err) {
			portsError = errorMessage(err, "No se pudo cambiar el puerto");
		} finally {
			portsSaving = false;
		}
	}

	async function loadSyncQueue() {
		syncLoading = true;
		syncError = null;
		try {
			syncQueue = await networkApi.pendingSync();
		} catch (err) {
			syncError = errorMessage(err, "No se pudo cargar la cola de sincronización");
		} finally {
			syncLoading = false;
		}
	}

	onMount(() => {
		networkStore.load();
		loadSyncQueue();
		if (!isSecondary) masterState().then((state) => (master = state)).catch(() => {});
	});

	async function processQueue() {
		processing = true;
		notice = null;
		try {
			await networkApi.processSync();
			await loadSyncQueue();
		} catch (err) {
			notice = errorMessage(err, "No se pudo procesar la cola");
		} finally {
			processing = false;
		}
	}

	async function retry(sale: QueuedSale) {
		notice = null;
		try {
			await queueStore.retry(sale.idempotencyKey);
		} catch (err) {
			notice = errorMessage(err, "No se pudo reintentar la venta");
		}
	}

	// El token completo solo existe en esta respuesta: no se guarda en el store.
	function showToken({ token, ...node }: NodeWithToken) {
		networkStore.upsert(node);
		issued = { nodeName: node.name, token };
		copied = copyFailed = false;
		tokenOpen = true;
	}

	let pairing = $state<{ code: string; expiresAt: string } | null>(null);
	let pairingOpen = $state(false);
	let pairingError = $state<string | null>(null);
	let now = $state(Date.now());
	const secondsLeft = $derived(pairing ? Math.max(0, Math.round((Date.parse(pairing.expiresAt) - now) / 1000)) : 0);

	// Cuenta regresiva mientras el código está en pantalla.
	$effect(() => {
		if (!pairingOpen) return;
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	async function openPairing() {
		pairingError = null;
		pairingOpen = true;
		try {
			pairing = await networkApi.createPairingCode();
			now = Date.now();
		} catch (err) {
			pairingError = errorMessage(err, "No se pudo generar el código");
		}
	}

	function openRegister() {
		form = { name: "", role: "SECONDARY", endpoint: "" };
		formError = null;
		registerOpen = true;
	}

	async function register(event: SubmitEvent) {
		event.preventDefault();
		registering = true;
		formError = null;
		try {
			const created = await networkApi.registerNode({
				name: form.name.trim(),
				role: form.role,
				endpoint: form.endpoint.trim() || undefined,
			});
			registerOpen = false;
			showToken(created);
		} catch (err) {
			formError = errorMessage(err, "No se pudo registrar la caja");
		} finally {
			registering = false;
		}
	}

	async function copyToken() {
		if (!issued) return;
		try {
			await navigator.clipboard.writeText(issued.token);
			copied = true;
		} catch {
			copyFailed = true;
		}
	}
</script>

<div class="mx-auto grid max-w-6xl gap-8">
	{#if notice}
		<Notice>{notice}</Notice>
	{/if}
	<Discrepancies />

	{#if master}
		<Panel title="Esta caja" description="Puertos de la caja principal en este computador">
			{#if master.apiPortMovedFrom || master.pgPortMovedFrom}
				<Notice tone="warning">
					{#if master.apiPortMovedFrom}
						El puerto {master.apiPortMovedFrom} del servidor lo estaba usando otro programa: Ivystock se pasó solo al {master.apiPort}.
					{/if}
					{#if master.pgPortMovedFrom}
						El puerto {master.pgPortMovedFrom} de la base de datos lo estaba usando otro programa: Ivystock se pasó solo al {master.pgPort}.
					{/if}
					Las otras cajas lo encuentran solas; si alguna se configuró a mano, actualiza su dirección.
				</Notice>
			{/if}
			{#if portsDone}
				<Notice tone="success">{portsDone}</Notice>
			{/if}
			<dl class="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-3">
				<div><dt class="text-sm text-fg-muted">Servidor</dt><dd class="font-medium tabular-nums">{master.apiPort}</dd></div>
				<div><dt class="text-sm text-fg-muted">Base de datos</dt><dd class="font-medium tabular-nums">{master.pgPort ?? "—"}</dd></div>
				<div><dt class="text-sm text-fg-muted">Búsqueda de cajas (UDP)</dt><dd class="font-medium tabular-nums">41234</dd></div>
			</dl>
			{#if isAdmin}
				<div class="mt-6 grid gap-3">
					<Notice tone="warning">
						Atención: estos ajustes son para personas con conocimientos de redes. Si no sabes qué es un puerto, no lo cambies:
						Ivystock elige uno libre automáticamente. Si lo necesitas, infórmate antes o pide ayuda a alguien que sepa.
					</Notice>
					<div><Button onclick={() => (portsConfirm = true)}>Cambiar puerto</Button></div>
					<HelpLink href={HELP.ports} />
				</div>
			{/if}
		</Panel>
	{/if}

	{#if isSecondary}
		<Panel
			title="Ventas guardadas en esta caja"
			description={$queueStore.lastSyncAt ? `Última sincronización: ${formatDateTime($queueStore.lastSyncAt)}` : "Aún no se ha sincronizado"}
		>
			{#snippet actions()}
				<Button disabled={$queueStore.flushing} onclick={() => queueStore.flush()}>
					<RefreshCw size={18} aria-hidden="true" />
					{$queueStore.flushing ? "Sincronizando…" : "Sincronizar ahora"}
				</Button>
			{/snippet}
			<p class="tabular-nums">
				{#if $queueStore.pending === 0}
					<span class="text-fg-muted">No hay ventas esperando envío.</span>
				{:else}
					<strong>{$queueStore.pending}</strong> {$queueStore.pending === 1 ? "venta espera" : "ventas esperan"} conexión con la caja principal.
				{/if}
			</p>
			{#if $queueStore.issues.length > 0}
				<h3 class="mt-6 mb-2 font-semibold text-warning">Ventas con problemas de sincronización</h3>
				<ul class="divide-y divide-border rounded-lg border border-border">
					{#each $queueStore.issues as sale (sale.idempotencyKey)}
						<li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
							<div class="min-w-0">
								<p class="font-medium tabular-nums">
									{formatDateTime(sale.createdAt)} · {sale.data.items.length} productos · {PAYMENT_LABEL[sale.data.paymentMethod as keyof typeof PAYMENT_LABEL] ?? sale.data.paymentMethod}
								</p>
								<p class="text-sm text-fg-muted">
									{sale.lastStatus === "CONFLICT" ? "Rechazada" : "Error del servidor, se reintentara"}: {sale.lastReason ??
										"Sin motivo informado"}
								</p>
							</div>
							<div class="flex gap-2">
								<Button variant="ghost" onclick={() => (discarding = sale)}>Descartar</Button>
								<Button onclick={() => retry(sale)}>Reintentar</Button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</Panel>
	{/if}

	<section class="grid gap-3" aria-labelledby="{formId}-nodes">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="{formId}-nodes" class="text-lg font-semibold">Cajas registradas</h2>
			<div class="flex gap-2">
				<Button variant="ghost" onclick={openRegister}>Registro manual</Button>
				<Button variant="primary" onclick={openPairing}>
					<Plus size={18} aria-hidden="true" />
					Conectar caja
				</Button>
			</div>
		</div>
		{#if !isSecondary}<PublicNetworkNotice />{/if}
		<Table
			label="Cajas registradas"
			rows={$networkStore.nodes.length}
			loading={$networkStore.loading}
			error={$networkStore.error}
			onretry={() => networkStore.load()}
			empty="Aún no hay cajas registradas"
		>
			{#snippet head()}
				<th>Nombre</th>
				<th>Tipo</th>
				<th>Dirección</th>
				<th>Estado</th>
				<th>Última conexión</th>
				<th><span class="sr-only">Acciones</span></th>
			{/snippet}
			{#each $networkStore.nodes as node (node.id)}
				{@const status = STATUS_BADGE[node.status]}
				<tr>
					<td class="font-medium">{node.name}</td>
					<td>{ROLE_NAME[node.role]}</td>
					<td class="text-sm text-fg-muted">{node.endpoint ?? "—"}</td>
					<td><Badge tone={status.tone}>{status.label}</Badge></td>
					<td class="whitespace-nowrap">{node.lastSeenAt ? formatDateTime(node.lastSeenAt) : "Nunca"}</td>
					<td class="py-1.5 text-right">
						<Button variant="ghost" onclick={() => (rotating = node)}>Nuevo token</Button>
					</td>
				</tr>
			{/each}
		</Table>
	</section>

	<section class="grid gap-3" aria-labelledby="{formId}-sync">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="{formId}-sync" class="text-lg font-semibold">Cola de sincronización</h2>
			<Button disabled={processing} onclick={processQueue}>{processing ? "Procesando…" : "Procesar ahora"}</Button>
		</div>
		<Table
			label="Cola de sincronización"
			rows={syncQueue.length}
			loading={syncLoading}
			error={syncError}
			onretry={loadSyncQueue}
			empty="No hay operaciones pendientes"
		>
			{#snippet head()}
				<th>Fecha</th>
				<th>Evento</th>
				<th>Entidad</th>
				<th class="text-right">Intentos</th>
				<th>Estado</th>
				<th>Último error</th>
			{/snippet}
			{#each syncQueue as entry (entry.id)}
				{@const status = STATUS_BADGE[entry.status]}
				<tr>
					<td class="whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
					<td>{SYNC_EVENT_LABEL[entry.eventType] ?? entry.eventType}</td>
					<td>{SYNC_ENTITY_LABEL[entry.entityType] ?? entry.entityType}</td>
					<td class="text-right">{entry.attempts}</td>
					<td><Badge tone={status.tone}>{status.label}</Badge></td>
					<td class="text-sm text-fg-muted">{entry.lastError ?? "—"}</td>
				</tr>
			{/each}
		</Table>
	</section>
</div>

<Modal bind:open={pairingOpen} title="Conectar una caja nueva" size="sm" onclose={() => networkStore.load()}>
	<div class="grid justify-items-center gap-4 text-center">
		{#if pairingError}
			<Notice>{pairingError}</Notice>
		{:else if pairing}
			<p class="text-fg-muted">En la caja nueva, durante la instalación, elige <b>Secundaria</b> y escribe este código:</p>
			<p class="figure text-6xl font-semibold tracking-[0.2em] text-accent" aria-live="polite">{pairing.code}</p>
			<p class="text-sm text-fg-muted">
				{secondsLeft > 0 ? `Vence en ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")} · sirve una sola vez` : "El código venció"}
			</p>
		{:else}
			<p class="text-fg-muted">Generando código…</p>
		{/if}
	</div>
	{#snippet footer()}
		<Button onclick={openPairing}>Nuevo código</Button>
		<Button variant="primary" onclick={() => (pairingOpen = false)}>Listo</Button>
	{/snippet}
</Modal>

<Modal bind:open={registerOpen} title="Registro manual de caja">
	<form id={formId} onsubmit={register} class="grid gap-4">
		<Field label="Nombre">
			<input bind:value={form.name} required minlength="2" class="input" />
		</Field>
		<Field label="Tipo">
			<select bind:value={form.role} class="input">
				{#each Object.entries(ROLE_NAME) as [role, label] (role)}
					<option value={role}>{label}</option>
				{/each}
			</select>
		</Field>
		<Field label="Dirección (opcional)" hint="Por ejemplo http://192.168.1.20:47300 (el puerto se ve en Red › Esta caja, en la caja principal)">
			<input bind:value={form.endpoint} type="url" class="input" />
		</Field>
		{#if formError}
			<Notice>{formError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (registerOpen = false)}>Cancelar</Button>
		<Button type="submit" form={formId} variant="primary" disabled={registering}>
			{registering ? "Registrando…" : "Registrar"}
		</Button>
	{/snippet}
</Modal>

<Modal bind:open={portsOpen} title="Cambiar puerto" size="sm">
	<form id="{formId}-ports" onsubmit={savePorts} class="grid gap-4">
		<p class="text-sm text-fg-muted">
			Úsalo solo si otro programa necesita estos puertos. Ivystock se reinicia unos segundos y pedirá permiso de administrador.
		</p>
		<Field label="Puerto del servidor" hint="Recomendado: 47300">
			<input bind:value={portsForm.api} type="number" min="1024" max="65535" required class="input tabular-nums" />
		</Field>
		<Field label="Puerto de la base de datos" hint="Recomendado: 47432">
			<input bind:value={portsForm.db} type="number" min="1024" max="65535" required class="input tabular-nums" />
		</Field>
		{#if portsError}
			<Notice>{portsError}</Notice>
		{/if}
	</form>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (portsOpen = false)}>Cancelar</Button>
		<Button type="submit" form="{formId}-ports" variant="primary" disabled={portsSaving}>
			{portsSaving ? "Cambiando…" : "Cambiar puerto"}
		</Button>
	{/snippet}
</Modal>

<Modal bind:open={tokenOpen} title="Token de {issued?.nodeName ?? ''}" onclose={() => (issued = null)}>
	<div class="grid gap-4">
		<Notice tone="warning">Cópialo ahora: no se volverá a mostrar. Se ingresa en la configuración de la caja secundaria.</Notice>
		<div class="flex items-center gap-2">
			<code class="min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 py-2.5 text-sm break-all">{issued?.token}</code>
			<Button onclick={copyToken}>
				<Copy size={18} aria-hidden="true" />
				{copied ? "Copiado" : "Copiar"}
			</Button>
		</div>
		{#if copyFailed}
			<Notice>No se pudo copiar el token: selecciónalo y cópialo manualmente.</Notice>
		{/if}
	</div>
	{#snippet footer()}
		<Button variant="primary" onclick={() => (tokenOpen = false)}>Listo</Button>
	{/snippet}
</Modal>

{#if rotating}
	{@const node = rotating}
	<ConfirmDialog
		title="Generar nuevo token"
		confirmLabel="Generar token"
		onconfirm={async () => showToken(await networkApi.rotateToken(node.id))}
		onclose={() => (rotating = null)}
	>
		El token actual de <strong>{node.name}</strong> dejará de funcionar y esa caja tendrá que configurarse con el nuevo.
	</ConfirmDialog>
{/if}

{#if portsConfirm}
	<ConfirmDialog
		title="¿Seguro que quieres cambiar el puerto?"
		confirmLabel="Sí, cambiar puerto"
		onconfirm={openPorts}
		onclose={() => (portsConfirm = false)}
	>
		Cambiar el puerto puede desconectar las otras cajas un momento. Hazlo solo si sabes lo que haces o con ayuda de alguien que sepa.
	</ConfirmDialog>
{/if}

{#if discarding}
	{@const sale = discarding}
	<ConfirmDialog
		title="Descartar venta"
		confirmLabel="Descartar venta"
		onconfirm={() => queueStore.discard(sale.idempotencyKey)}
		onclose={() => (discarding = null)}
	>
		La venta se eliminará de esta caja y no se enviará a la caja principal. Esta acción no se puede deshacer.
	</ConfirmDialog>
{/if}
