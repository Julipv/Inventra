<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/stores";
	import { ChevronDown, Wrench } from "@lucide/svelte";
	import { authStore } from "$lib/stores/auth.store";
	import { isActive, NAV_GROUPS, navFor, type NavItem } from "./nav";

	const items = $derived(navFor($authStore.user?.role));
	const sections = $derived(
		[
			{ group: null, items: items.filter((i) => !i.group) },
			...NAV_GROUPS.map((group) => ({ group, items: items.filter((i) => i.group === group) })),
		].filter((section) => section.items.length > 0),
	);

	// Administración va plegada: se usa poco y alarga el menú. Se abre sola al entrar a una de sus
	// pantallas desde fuera, pero el clic en "Admin" siempre la abre o la cierra.
	const adminActive = $derived(items.some((i) => i.group === "Administración" && isActive($page.url.pathname, i.href)));
	let adminOpen = $state(false);
	$effect(() => {
		if (adminActive) adminOpen = true;
	});
	const showAdmin = $derived(adminOpen);
</script>

<!-- Dock flotante: icono + nombre corto, agrupado por tarea. -->
<nav
	aria-label="Menú principal"
	class="m-3 mr-0 flex w-[5.75rem] shrink-0 flex-col items-center dock overflow-x-hidden overflow-y-auto rounded-[1.75rem] border border-border bg-surface py-3"
>
	{#each sections as section, i (section.group ?? "top")}
		{#if i > 0}<span class="my-1.5 h-px w-10 shrink-0 bg-border" aria-hidden="true"></span>{/if}
		{#if section.group === "Administración"}
			<button type="button" class="dock-item" aria-expanded={showAdmin} onclick={() => (adminOpen = !adminOpen)}>
				<span class="dock-icon"><Wrench size={20} aria-hidden="true" /></span>
				<span class="flex items-center gap-0.5 text-[0.6875rem] leading-tight">
					Admin
					<ChevronDown size={12} aria-hidden="true" class="transition-transform duration-150 {showAdmin ? 'rotate-180' : ''}" />
				</span>
			</button>
			{#if showAdmin}
				{#each section.items as item (item.href)}
					{@render link(item)}
				{/each}
			{/if}
		{:else}
			<div role="group" aria-label={section.group ?? "Inicio"} class="grid justify-items-center gap-1">
				{#each section.items as item (item.href)}
					{@render link(item)}
				{/each}
			</div>
		{/if}
	{/each}
</nav>

{#snippet link(item: NavItem)}
	{@const active = isActive($page.url.pathname, item.href)}
	<a href={resolve(item.href)} aria-current={active ? "page" : undefined} class="dock-item" class:active title={item.label}>
		<span class="dock-icon"><item.icon size={20} aria-hidden="true" /></span>
		<span class="text-[0.6875rem] leading-tight">{item.short ?? item.label}</span>
	</a>
{/snippet}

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
	button.dock-item {
		cursor: pointer;
	}
	button.dock-item:disabled {
		cursor: default;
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
