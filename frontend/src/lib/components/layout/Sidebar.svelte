<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/stores";
	import { PanelLeftClose, PanelLeftOpen } from "@lucide/svelte";
	import logo from "$lib/assets/logo/logo.png";
	import Watermark from "$features/legal/Watermark.svelte";
	import { authStore } from "$lib/stores/auth.store";
	import { isActive, navFor } from "./nav";

	const STORAGE_KEY = "inventra.sidebar.collapsed";

	let collapsed = $state(readCollapsed());
	const items = $derived(navFor($authStore.user?.role));

	function readCollapsed() {
		try {
			return localStorage.getItem(STORAGE_KEY) === "1";
		} catch {
			return false;
		}
	}

	function toggle() {
		collapsed = !collapsed;
		try {
			localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
		} catch {
			// Sin almacenamiento la preferencia dura solo esta sesion.
		}
	}
</script>

<aside
	class="flex shrink-0 flex-col border-r border-border bg-surface {collapsed ? 'w-[4.5rem]' : 'w-60'}"
	aria-label="Menú principal"
>
	<div class="flex h-16 items-center gap-3 border-b border-border px-4">
		<img src={logo} alt="" class="size-9 shrink-0 object-contain" draggable="false" />
		<span class="text-lg font-semibold tracking-tight {collapsed ? 'sr-only' : ''}">Inventra</span>
	</div>

	<nav class="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
		{#each items as item (item.href)}
			{@const active = isActive($page.url.pathname, item.href)}
			<a
				href={resolve(item.href)}
				title={collapsed ? item.label : undefined}
				aria-current={active ? "page" : undefined}
				class="flex min-h-11 items-center gap-3 rounded-lg px-3 text-base {active
					? 'bg-surface-2 font-medium text-fg'
					: 'text-fg-muted hover:bg-surface-2 hover:text-fg'}"
			>
				<item.icon size={20} aria-hidden="true" class="shrink-0 {active ? 'text-accent' : ''}" />
				<span class="truncate {collapsed ? 'sr-only' : ''}">{item.label}</span>
			</a>
		{/each}
	</nav>

	<div class="grid gap-2 border-t border-border p-3">
		{#if !collapsed}
			<Watermark class="px-3" />
		{/if}
		<button
			type="button"
			onclick={toggle}
			aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
			title={collapsed ? "Expandir menú" : "Contraer menú"}
			class="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-fg-muted hover:bg-surface-2 hover:text-fg"
		>
			{#if collapsed}
				<PanelLeftOpen size={20} aria-hidden="true" class="shrink-0" />
			{:else}
				<PanelLeftClose size={20} aria-hidden="true" class="shrink-0" />
				<span class="text-sm">Contraer menú</span>
			{/if}
		</button>
	</div>
</aside>
