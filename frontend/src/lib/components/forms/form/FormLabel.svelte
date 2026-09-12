<script lang="ts">
	import type { Snippet } from "svelte";
	import type { FormLabelProps } from "./types";

	let {
		required = false,
		children
	}: FormLabelProps & { children?: Snippet } = $props();
</script>

<label>

	{@render children?.()}

	{#if required}
		<span>*</span>
	{/if}

</label>

<style>

label{

	display:flex;
	align-items:center;
	gap:.25rem;

	font-size:.95rem;
	font-weight:600;

	color:var(--text-primary);

}

span{

	color:var(--color-danger,#ef4444);

}

</style>
