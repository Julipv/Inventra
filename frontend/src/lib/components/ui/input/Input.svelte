<script lang="ts">

	import type { InputProps } from "./types";

	let {

		value = $bindable(""),

		label,

		placeholder = "",

		type = "text",

		disabled = false,

		required = false,

		error,

		hint,

		name,

		id,

		autocomplete

	}: InputProps = $props();

</script>

<div class="input-group">

	{#if label}

	<label for={id}>

		{label}

		{#if required}

			<span>*</span>

		{/if}

	</label>

	{/if}

	<input

		bind:value

		{id}

		{name}

		{type}

		{placeholder}

		{disabled}

		{autocomplete}

	/>

	{#if hint && !error}

		<p class="hint">

			{hint}

		</p>

	{/if}

	{#if error}

		<p class="error">

			{error}

		</p>

	{/if}

</div>

<style>

.input-group{

	display:flex;

	flex-direction:column;

	gap:.45rem;

	width:100%;

}

label{

	font-size:.92rem;

	font-weight:600;

	color:var(--text-primary);

}

label span{

	color:var(--color-danger,#ef4444);

}

input{

	width:100%;

	padding:.85rem 1rem;

	border-radius:12px;

	border:1px solid var(--border-color);

	background:var(--surface-color);

	color:var(--text-primary);

	font-size:.95rem;

	outline:none;

	transition:.2s;

	box-sizing:border-box;

}

input:focus{

	border-color:var(--color-primary);

	box-shadow:0 0 0 3px rgba(34,197,94,.15);

}

input:disabled{

	opacity:.6;

	cursor:not-allowed;

}

.hint{

	margin:0;

	font-size:.8rem;

	color:var(--text-secondary);

}

.error{

	margin:0;

	font-size:.8rem;

	color:var(--color-danger,#ef4444);

}

</style>