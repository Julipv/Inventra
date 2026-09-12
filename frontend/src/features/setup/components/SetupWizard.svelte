<script lang="ts">
	import { setupStore } from "../stores/setup.store";

	import WelcomeStep from "./WelcomeStep.svelte";
	import NodeTypeStep from "./NodeTypeStep.svelte";
	import MasterSetupStep from "./MasterSetupStep.svelte";
	import SecondarySetupStep from "./SecondarySetupStep.svelte";
	import AdminStep from "./AdminStep.svelte";
	import SummaryStep from "./SummaryStep.svelte";
</script>

<div class="wizard">

	{#if $setupStore.step === "WELCOME"}
		<WelcomeStep />

	{:else if $setupStore.step === "NODE_TYPE"}
		<NodeTypeStep />

	{:else if $setupStore.step === "MASTER"}
		<MasterSetupStep />

	{:else if $setupStore.step === "SECONDARY"}
		<SecondarySetupStep />

	{:else if $setupStore.step === "ADMIN"}
		<AdminStep />

	{:else if $setupStore.step === "SUMMARY"}
		<SummaryStep />
	{/if}

</div>

<style>
	.wizard{
		width:min(850px,95vw);

		min-height:650px;

		background:var(--surface,#18181b);

		border:1px solid rgba(255,255,255,.08);

		border-radius:20px;

		padding:40px;

		box-shadow:0 20px 60px rgba(0,0,0,.35);
	}
</style>