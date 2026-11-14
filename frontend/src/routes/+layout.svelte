<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { page } from "$app/stores";
	import { authStore } from "$lib/stores/auth.store";
	import { themeStore } from "$lib/stores/theme.store";
	import AppLayout from "$lib/components/layout/AppLayout.svelte";

	const PUBLIC_ROUTES = new Set(["/login", "/setup", "/splash"]);

	$: isPublic = PUBLIC_ROUTES.has($page.url.pathname);

	onMount(() => themeStore.init());

	$: if (!isPublic && $authStore.status === "idle") authStore.bootstrap();
	$: if (!isPublic && $authStore.status === "unauthenticated") goto("/login");
</script>

{#if isPublic}
	<slot />
{:else if $authStore.status === "authenticated"}
	<AppLayout>
		<slot />
	</AppLayout>
{:else}
	<div class="loading">
		<p>Cargando...</p>
	</div>
{/if}

<style>
	.loading {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100vh;
		color: #94a3b8;
	}
</style>
