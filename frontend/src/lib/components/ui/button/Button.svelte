<script lang="ts">
	import type { Snippet } from "svelte";
	import type { ButtonProps } from "./types";

	let {
		variant = "primary",
		size = "md",
		loading = false,
		disabled = false,
		type = "button",
		onclick,
		children
	}: ButtonProps & { children?: Snippet } = $props();
</script>

<button
	{type}
	class="button {variant} {size}"
	disabled={disabled || loading}
	{onclick}
>
	{#if loading}
		<span class="loader"></span>
	{/if}

	{@render children?.()}
</button>

<style>

.button{

	display:inline-flex;
	align-items:center;
	justify-content:center;
	gap:.5rem;

	border:none;

	border-radius:12px;

	cursor:pointer;

	font-weight:600;

	transition:.2s;

}

.button:disabled{

	cursor:not-allowed;

	opacity:.65;

}

/* Tamaños */

.sm{

	padding:.55rem .9rem;

	font-size:.85rem;

}

.md{

	padding:.8rem 1.2rem;

	font-size:.95rem;

}

.lg{

	padding:1rem 1.6rem;

	font-size:1rem;

}

/* Variantes */

.primary{

	background:var(--color-primary);

	color:white;

}

.primary:hover{

	filter:brightness(1.05);

}

.secondary{

	background:var(--surface-color);

	color:var(--text-primary);

	border:1px solid var(--border-color);

}

.outline{

	background:transparent;

	border:1px solid var(--color-primary);

	color:var(--color-primary);

}

.ghost{

	background:transparent;

	color:var(--text-primary);

}

.danger{

	background:var(--color-danger);

	color:white;

}

.loader{

	width:16px;
	height:16px;

	border-radius:999px;

	border:2px solid rgba(255,255,255,.3);

	border-top-color:white;

	animation:spin .8s linear infinite;

}

@keyframes spin{

	to{

		transform:rotate(360deg);

	}

}

</style>
