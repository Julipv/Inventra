<script lang="ts">
	import { onMount } from "svelte";

	import SplashLogo from "$lib/components/layout/Logo.svelte";

	import { startup } from "$features/splash/services/startup";
	import { splashStore } from "$features/splash/stores/splash.store";

	onMount(async () => {
		await startup();
	});
</script>

<div class="splash">
	<div class="content">
		<SplashLogo />

		<h1>Inventra</h1>

		<p>Inventory Management System</p>

		<div class="loader">
			<div
				class="progress"
				style={`width: ${$splashStore.progress}%`}
			></div>
		</div>

		<span>
			{$splashStore.steps[$splashStore.currentStep]?.label}
		</span>

		<small>{$splashStore.progress}%</small>
	</div>
</div>

<style>
	.splash {
		width: 100%;
		height: 100vh;

		display: flex;
		align-items: center;
		justify-content: center;

		background: var(--background);
	}

	.content {
		width: 360px;

		display: flex;
		flex-direction: column;
		align-items: center;

		gap: 18px;
	}

	h1 {
		margin: 0;

		font-size: 2rem;
		font-weight: 700;
	}

	p {
		margin: 0;

		color: var(--text-secondary);
	}

	.loader {
		width: 100%;
		height: 8px;

		border-radius: 999px;

		background: #1f2937;

		overflow: hidden;
	}

	.progress {
		height: 100%;

		background: #22c55e;

		border-radius: inherit;

		transition: width 350ms ease;
	}

	span {
		font-size: .9rem;
		color: #94a3b8;
	}

	small {
		font-size: .8rem;
		color: #64748b;
	}
</style>