<script lang="ts">
	import type { Snippet } from "svelte";
	import Header from "./Header.svelte";
	import Sidebar from "./Sidebar.svelte";

	let { children }: { children: Snippet } = $props();
</script>

<div class="flex h-dvh bg-bg text-fg">
	<Sidebar />
	<div class="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
		<div class="aurora -z-10" aria-hidden="true"></div>
		<Header />
		<main class="flex-1 overflow-auto px-8 pt-2 pb-8">
			{@render children()}
		</main>
	</div>
</div>
