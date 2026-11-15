<script lang="ts">
	import { Maximize, Minimize } from "@lucide/svelte";
	import { isTauri } from "@tauri-apps/api/core";
	import Button from "$lib/components/ui/Button.svelte";
	import { fullscreen, setFullscreen } from "$lib/fullscreen";

	const label = $derived($fullscreen ? "Salir de pantalla completa (Esc)" : "Pantalla completa (F11)");
</script>

{#if isTauri()}
	<Button variant="ghost" iconOnly onclick={() => setFullscreen(!$fullscreen)} aria-label={label} title={label}>
		{#if $fullscreen}
			<Minimize size={20} aria-hidden="true" />
		{:else}
			<Maximize size={20} aria-hidden="true" />
		{/if}
	</Button>
{/if}
