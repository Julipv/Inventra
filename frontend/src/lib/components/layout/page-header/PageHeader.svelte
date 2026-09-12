<script lang="ts">
	import type { Snippet } from "svelte";
	import type { PageHeaderProps } from "./types";

	let {
		title,
		description,
		children
	}: PageHeaderProps & { children?: Snippet } = $props();
</script>

<header class="page-header">

	<div class="content">

		<h1>{title}</h1>

		{#if description}

			<p>{description}</p>

		{/if}

	</div>

	<div class="actions">

		{@render children?.()}

	</div>

</header>

<style>

.page-header{

	display:flex;

	align-items:flex-start;

	justify-content:space-between;

	gap:1.5rem;

	margin-bottom:2rem;

}

.content{

	display:flex;

	flex-direction:column;

	gap:.35rem;

}

h1{

	margin:0;

	font-size:2rem;

	font-weight:700;

	color:var(--text-primary);

}

p{

	margin:0;

	color:var(--text-secondary);

	font-size:.95rem;

	max-width:650px;

}

.actions{

	display:flex;

	align-items:center;

	gap:.75rem;

}

</style>
