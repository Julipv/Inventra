<script lang="ts">
	import { page } from "$app/stores";
	import { Maximize, Minimize, Moon, Sun } from "@lucide/svelte";
	import { isTauri } from "@tauri-apps/api/core";
	import { fullscreen, setFullscreen } from "$lib/fullscreen";
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import Help from "$lib/components/ui/Help.svelte";
	import { connectionStore } from "$lib/stores/connection.store";
	import { queueStore } from "$features/offline/queue.store";
	import { themeStore } from "$lib/stores/theme.store";
	import { isActive, NAV_ITEMS } from "./nav";
	import CommandPalette from "./CommandPalette.svelte";
	import UserMenu from "./UserMenu.svelte";

	$effect(() => connectionStore.watch());
	$effect(() => queueStore.start());

	const current = $derived(NAV_ITEMS.find((item) => isActive($page.url.pathname, item.href)));

	const status = $derived.by(() => {
		const { master, pending } = $connectionStore;
		if (master === "offline") return { tone: "bg-danger", label: "Sin conexión con el servidor" };
		if (master === "checking") return { tone: "bg-warning", label: "Verificando conexión" };
		if (pending > 0) return { tone: "bg-warning", label: `Conectado · ${pending} por sincronizar` };
		return { tone: "bg-success", label: "Conectado" };
	});
</script>

<header class="flex h-24 shrink-0 items-center justify-between gap-6 pr-8 pl-8">
	<div class="flex min-w-0 items-center gap-3">
		<img src={logo} alt="Inventra" class="size-9 shrink-0 object-contain" draggable="false" />
		<span class="h-8 w-px shrink-0 bg-border" aria-hidden="true"></span>
		<h1 class="truncate text-3xl font-semibold">{current?.label ?? "Inventra"}</h1>
		{#if current}
			<Help title={current.label}>{current.help}</Help>
		{/if}
	</div>

	<div class="flex items-center gap-2">
		<CommandPalette />
		<p class="glass mr-2 flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-fg-muted" role="status">
			<span class="size-2 shrink-0 rounded-full {status.tone}" aria-hidden="true"></span>
			{status.label}
		</p>
		{#if isTauri()}
			<Button
				variant="ghost"
				iconOnly
				onclick={() => setFullscreen(!$fullscreen)}
				aria-label={$fullscreen ? "Salir de pantalla completa (Esc)" : "Pantalla completa (F11)"}
				title={$fullscreen ? "Salir de pantalla completa (Esc)" : "Pantalla completa (F11)"}
			>
				{#if $fullscreen}
					<Minimize size={20} aria-hidden="true" />
				{:else}
					<Maximize size={20} aria-hidden="true" />
				{/if}
			</Button>
		{/if}
		<Button
			variant="ghost"
			iconOnly
			onclick={themeStore.toggle}
			aria-label={$themeStore === "dark" ? "Usar tema claro" : "Usar tema oscuro"}
			title={$themeStore === "dark" ? "Usar tema claro" : "Usar tema oscuro"}
		>
			{#if $themeStore === "dark"}
				<Sun size={20} aria-hidden="true" />
			{:else}
				<Moon size={20} aria-hidden="true" />
			{/if}
		</Button>
		<UserMenu />
	</div>
</header>
