<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/stores";
	import { authStore } from "$lib/stores/auth.store";
	import "$lib/stores/theme.store";
	import AppLayout from "$lib/components/layout/AppLayout.svelte";

	let { children }: { children: Snippet } = $props();

	const PUBLIC_ROUTES = new Set(["/login", "/setup", "/splash", "/legal"]);

	const isPublic = $derived(PUBLIC_ROUTES.has($page.url.pathname));

	$effect(() => {
		if (isPublic) return;
		if ($authStore.status === "idle") authStore.bootstrap();
		if ($authStore.status === "unauthenticated") goto(resolve("/login"));
	});
</script>

{#if isPublic}
	{@render children()}
{:else if $authStore.status === "authenticated"}
	<AppLayout>
		{@render children()}
	</AppLayout>
{:else}
	<p class="grid h-dvh place-items-center text-fg-muted">Cargando…</p>
{/if}
