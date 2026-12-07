<script lang="ts">
	import { isTauri } from "@tauri-apps/api/core";
	import { FolderOpen } from "@lucide/svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import { revealFile } from "./receiptPdf";

	// Aviso corto tras guardar el PDF: nombre del archivo, la carpeta en letra pequeña y botón para verlo.
	let { path }: { path: string } = $props();

	const cut = $derived(Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")));
	const name = $derived(path.slice(cut + 1));
	const folder = $derived(cut > 0 ? path.slice(0, cut) : "");
	let error = $state<string | null>(null);
</script>

<div role="status" class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-success bg-surface-2 px-4 py-3">
	<div class="min-w-0">
		<p class="font-medium text-success">PDF guardado: {name}</p>
		{#if folder}<p class="text-xs [overflow-wrap:anywhere] text-fg-muted">{folder}</p>{/if}
		{#if error}<p class="text-xs text-danger">{error}</p>{/if}
	</div>
	{#if isTauri() && folder}
		<Button variant="ghost" onclick={() => revealFile(path).catch((e) => (error = String(e)))}>
			<FolderOpen size={18} aria-hidden="true" />
			Mostrar
		</Button>
	{/if}
</div>
