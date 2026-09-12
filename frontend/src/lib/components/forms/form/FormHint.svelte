<script lang="ts">
	import type { Snippet } from "svelte";
	import type { FormHintProps } from "./types";

	let { text, children }: FormHintProps & { children?: Snippet } = $props();
</script>

<p class="hint">

	{text}

	{@render children?.()}

</p>

<style>

.hint{

	font-size:.82rem;

	color:var(--text-secondary);

	margin:0;

}

</style>
