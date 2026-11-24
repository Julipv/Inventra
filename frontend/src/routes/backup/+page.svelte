<script lang="ts">
	import { errorMessage } from "$lib/format";
	import { healthApi } from "$lib/api";
	import Button from "$lib/components/ui/Button.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import Panel from "$lib/components/ui/Panel.svelte";
	import { configService } from "$lib/services/config";

	// PostgreSQL propio de Inventra: su puerto está en master.json y la clave de postgres en secrets\postgres.pw.
	const BACKUP_COMMAND = [
		"$port = (Get-Content C:\\ProgramData\\Inventra\\master.json | ConvertFrom-Json).pgPort",
		"$env:PGPASSWORD = Get-Content C:\\ProgramData\\Inventra\\secrets\\postgres.pw",
		'& "C:\\ProgramData\\Inventra\\pgsql\\bin\\pg_dump.exe" -h 127.0.0.1 -p $port -U postgres -d inventra -F c -f respaldo.dump',
	].join("\n");
	const serverUrl = configService.load().apiBaseUrl;

	let healthy = $state(false);
	let checking = $state(false);
	let error = $state<string | null>(null);

	async function check() {
		checking = true;
		error = null;
		try {
			await healthApi.check();
			healthy = true;
		} catch (err) {
			healthy = false;
			error = errorMessage(err, "No se pudo conectar con el servidor");
		} finally {
			checking = false;
		}
	}
</script>

<div class="mx-auto grid max-w-2xl gap-6">
	<Panel title="Estado del servidor" description={serverUrl}>
		{#snippet actions()}
			<Button disabled={checking} onclick={check}>{checking ? "Verificando…" : "Verificar ahora"}</Button>
		{/snippet}
		{#if error}
			<Notice>{error}</Notice>
		{:else if healthy}
			<!-- /health responde 503 si la base de datos no contesta, así que llegar aquí implica ambos en línea. -->
			<Notice tone="success">Servidor y base de datos en línea</Notice>
		{:else}
			<p class="text-fg-muted">Verifica que el servidor y la base de datos respondan antes de hacer un respaldo.</p>
		{/if}
	</Panel>

	<Panel title="Respaldo de la base de datos">
		<div class="grid gap-3">
			<p>En la caja principal, abre PowerShell como administrador y ejecuta:</p>
			<pre class="overflow-x-auto rounded-lg border border-border bg-bg px-4 py-3 text-sm"><code>{BACKUP_COMMAND}</code></pre>
			<p class="text-sm text-fg-muted">Guarda el archivo resultante fuera de ese computador, por ejemplo en una memoria USB. Antes de cada actualización se guarda además un respaldo automático en C:\ProgramData\Inventra\backups.</p>
		</div>
	</Panel>
</div>
