<script lang="ts">
	import type { Snippet } from "svelte";
	import Header from "./Header.svelte";
	import Sidebar from "./Sidebar.svelte";

	let { children }: { children: Snippet } = $props();
</script>

<div class="flex h-dvh bg-bg text-fg">
	<Sidebar />
	<div class="flex min-w-0 flex-1 flex-col">
		<Header />
		<main class="flex-1 overflow-auto p-6">
			{@render children()}
		</main>
	</div>
</div>
