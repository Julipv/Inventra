<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/stores";
	import { authStore } from "$lib/stores/auth.store";
	import { isActive, navFor } from "./nav";

	const items = $derived(navFor($authStore.user?.role));
</script>

<!-- Dock flotante: icono + nombre corto, siempre visible para quien no conoce la app. -->
<nav aria-label="Menú principal" class="glass m-3 mr-0 flex w-[5.75rem] shrink-0 flex-col items-center dock gap-1 overflow-x-hidden overflow-y-auto rounded-[1.75rem] border border-border py-3">
	{#each items as item (item.href)}
		{@const active = isActive($page.url.pathname, item.href)}
		<a href={resolve(item.href)} aria-current={active ? "page" : undefined} class="dock-item" class:active>
			<span class="dock-icon"><item.icon size={20} aria-hidden="true" /></span>
			<span class="text-[0.6875rem] leading-tight">{item.short ?? item.label}</span>
		</a>
	{/each}
</nav>

<style>
	/* Centrado vertical; "safe" evita cortar arriba si las secciones no caben. */
	.dock {
		justify-content: safe center;
	}
	.dock-item {
		display: grid;
		justify-items: center;
		gap: 0.125rem;
		width: 4.75rem;
		padding: 0.25rem 0;
		color: var(--text-muted);
		text-align: center;
		transition: color 150ms ease-out;
	}
	.dock-item:hover {
		color: var(--text);
	}
	.dock-icon {
		display: grid;
		place-items: center;
		width: 3rem;
		height: 1.875rem;
		border-radius: 999px;
		transition:
			background-color 200ms ease-out,
			color 200ms ease-out;
	}
	.dock-item:hover .dock-icon {
		background: var(--surface-2);
	}
	.dock-item.active {
		color: var(--text);
		font-weight: 600;
	}
	.dock-item.active .dock-icon {
		background: var(--accent);
		color: var(--accent-contrast);
	}
</style>
