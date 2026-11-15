<script lang="ts">
	import { CREDIT } from "./legal";

	let { class: className = "" }: { class?: string } = $props();
</script>

<p class="text-xs text-fg-muted {className}">{CREDIT}</p>
