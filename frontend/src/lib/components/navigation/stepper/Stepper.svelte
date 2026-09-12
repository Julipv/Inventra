<script lang="ts">
	import StepItem from "./StepItem.svelte";
	import type { Step } from "./types";

	export let steps: Step[] = [];
	export let currentStep = 0;

	function getStatus(index: number) {
		if (index < currentStep) return "completed";
		if (index === currentStep) return "current";
		return "pending";
	}
</script>

<div class="stepper">

	{#each steps as step, index}

		<StepItem
			title={step.title}
			status={getStatus(index)}
			last={index === steps.length - 1}
		/>

	{/each}

</div>