<script lang="ts">
	import type { Snippet } from "svelte";
	import { page } from "$app/stores";
	import Header from "./Header.svelte";
	import Sidebar from "./Sidebar.svelte";

	let { children }: { children: Snippet } = $props();
</script>

<div class="backdrop relative isolate flex h-dvh overflow-hidden text-fg">
	{#if $page.url.pathname === "/dashboard"}
		<div class="aurora" aria-hidden="true"></div>
	{/if}
	<Sidebar />
	<div class="flex min-w-0 flex-1 flex-col">
		<Header />
		<main class="flex-1 overflow-x-hidden overflow-y-auto px-8 pt-2 pb-8">
			{@render children()}
		</main>
	</div>
</div>
