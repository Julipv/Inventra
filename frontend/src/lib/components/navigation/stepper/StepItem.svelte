<script lang="ts">
	import Check from "@lucide/svelte/icons/check";

	type Status = "completed" | "current" | "pending";

	export let title: string;
	export let status: Status;
	export let last = false;
</script>

<div class="step">

	<div class="circle {status}">
		{#if status === "completed"}
			<Check size={16}/>
		{:else}
			<div class="dot"></div>
		{/if}
	</div>

	{#if !last}
		<div class="line {status}"></div>
	{/if}

	<span>{title}</span>

</div>