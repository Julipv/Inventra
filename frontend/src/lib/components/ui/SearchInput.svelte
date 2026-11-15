<script lang="ts">
	import { Search } from "@lucide/svelte";

	let {
		value = $bindable(""),
		label,
		autofocus = false,
		class: className = "",
	}: { value?: string; label: string; autofocus?: boolean; class?: string } = $props();
</script>

<div class="relative {className}">
	<Search size={18} class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
	<!-- svelte-ignore a11y_autofocus -->
	<input bind:value type="search" placeholder={label} aria-label={label} {autofocus} class="input pl-10" />
</div>
