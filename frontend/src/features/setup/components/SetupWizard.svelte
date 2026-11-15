<script lang="ts">
	import { setupStore } from "../stores/setup.store";
	import MasterSetupStep from "./MasterSetupStep.svelte";
	import NodeTypeStep from "./NodeTypeStep.svelte";
	import SecondarySetupStep from "./SecondarySetupStep.svelte";
	import SummaryStep from "./SummaryStep.svelte";
	import WelcomeStep from "./WelcomeStep.svelte";
</script>

<div class="w-full max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-10">
	{#if $setupStore.step === "WELCOME"}
		<WelcomeStep />
	{:else if $setupStore.step === "NODE_TYPE"}
		<NodeTypeStep />
	{:else if $setupStore.step === "MASTER"}
		<MasterSetupStep />
	{:else if $setupStore.step === "SECONDARY"}
		<SecondarySetupStep />
	{:else if $setupStore.step === "SUMMARY"}
		<SummaryStep />
	{/if}
</div>
