<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/stores";
	import { authStore } from "$lib/stores/auth.store";
	import { themeStore } from "$lib/stores/theme.store";

	$: title = $page.url.pathname.split("/").filter(Boolean)[0] || "dashboard";
	$: displayTitle = title.charAt(0).toUpperCase() + title.slice(1);

	async function logout() {
		await authStore.logout();
		goto("/login");
	}
</script>

<header>
	<div>
		<h1>{displayTitle}</h1>
	</div>

	<div class="actions">
		<button on:click={() => themeStore.toggle()} title="Cambiar tema">
			{$themeStore === "dark" ? "☀" : "☾"}
		</button>
		{#if $authStore.user}
			<button class="primary" on:click={logout}>Salir</button>
		{/if}
	</div>
</header>

<style>
	header {
		height: 64px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0 22px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.05);
		background: rgba(11, 13, 18, 0.6);
		backdrop-filter: blur(8px);
	}

	h1 {
		margin: 0;
		font-size: 1.1rem;
		font-weight: 600;
		text-transform: capitalize;
	}

	.actions {
		display: flex;
		gap: 8px;
	}

	button {
		padding: 7px 12px;
		border-radius: 9px;
		border: 1px solid rgba(255, 255, 255, 0.06);
		background: rgba(255, 255, 255, 0.04);
		color: inherit;
		cursor: pointer;
		font-size: 0.9rem;
		min-width: 36px;
	}

	button.primary {
		background: rgba(239, 68, 68, 0.12);
		color: #fca5a5;
		border-color: rgba(239, 68, 68, 0.25);
	}

	button:hover {
		background: rgba(255, 255, 255, 0.08);
	}
</style>
