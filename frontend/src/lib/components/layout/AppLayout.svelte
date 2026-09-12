<script lang="ts">
	import Sidebar from './Sidebar.svelte';
	import Header from './Header.svelte';
</script>

<div class="app">
	<Sidebar />

	<div class="content">
		<Header />

		<main>
			<slot />
		</main>
	</div>
</div>

<style>
	.app {
		display: flex;
		height: 100vh;
		background: var(--color-background);
		color: var(--color-text);
	}

	.content {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}

	main {
		flex: 1;
		padding: 24px;
		overflow: auto;
	}
</style>