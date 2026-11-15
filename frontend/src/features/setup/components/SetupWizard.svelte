<script lang="ts">
	import LegalFooter from "$features/legal/LegalFooter.svelte";
	import { setupStore } from "../stores/setup.store";
	import MasterSetupStep from "./MasterSetupStep.svelte";
	import NodeTypeStep from "./NodeTypeStep.svelte";
	import SecondarySetupStep from "./SecondarySetupStep.svelte";
	import SummaryStep from "./SummaryStep.svelte";
	import WelcomeStep from "./WelcomeStep.svelte";
</script>

<div class="grid w-full max-w-2xl gap-6">
	<div class="rounded-lg border border-border bg-surface p-6 sm:p-10">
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
	<LegalFooter />
</div>
