<script lang="ts">
	import type { FormErrorProps } from "./types";

	let { message }: FormErrorProps = $props();
</script>

{#if message}

<p class="error">

	{message}

</p>

{/if}

<style>

.error{

	margin:0;

	font-size:.82rem;

	color:var(--color-danger,#ef4444);

	font-weight:500;

}

</style>