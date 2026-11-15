<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/stores";
	import { authStore } from "$lib/stores/auth.store";
	import "$lib/stores/theme.store";
	import AppLayout from "$lib/components/layout/AppLayout.svelte";
	import { isTauri } from "@tauri-apps/api/core";
	import { getCurrentWindow } from "@tauri-apps/api/window";

	let { children }: { children: Snippet } = $props();

	const PUBLIC_ROUTES = new Set(["/login", "/setup", "/splash", "/legal"]);

	const isPublic = $derived(PUBLIC_ROUTES.has($page.url.pathname));

	// La app abre en pantalla completa: F11 alterna y Esc sale. Si hay un diálogo o
	// ayuda abierta, Esc solo la cierra a ella.
	function fullscreenKeys(event: KeyboardEvent) {
		if (!isTauri()) return;
		const win = getCurrentWindow();
		if (event.key === "F11") {
			event.preventDefault();
			win.isFullscreen().then((on) => win.setFullscreen(!on));
		} else if (event.key === "Escape" && !document.querySelector("dialog[open], :popover-open")) {
			win.setFullscreen(false);
		}
	}

	$effect(() => {
		if (isPublic) return;
		if ($authStore.status === "idle") authStore.bootstrap();
		if ($authStore.status === "unauthenticated") goto(resolve("/login"));
	});
</script>

<svelte:window onkeydown={fullscreenKeys} />

{#if isPublic}
	{@render children()}
{:else if $authStore.status === "authenticated"}
	<AppLayout>
		{@render children()}
	</AppLayout>
{:else}
	<p class="grid h-dvh place-items-center text-fg-muted">Cargando…</p>
{/if}
