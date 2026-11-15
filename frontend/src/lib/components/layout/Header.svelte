<script lang="ts">
	import { page } from "$app/stores";
	import { Moon, Sun } from "@lucide/svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import Help from "$lib/components/ui/Help.svelte";
	import { connectionStore } from "$lib/stores/connection.store";
	import { queueStore } from "$features/offline/queue.store";
	import { themeStore } from "$lib/stores/theme.store";
	import { isActive, NAV_ITEMS } from "./nav";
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

<header class="flex h-24 shrink-0 items-center justify-between gap-6 px-8">
	<div class="flex min-w-0 items-center gap-2">
		<h1 class="truncate text-3xl font-semibold">{current?.label ?? "Inventra"}</h1>
		{#if current}
			<Help title={current.label}>{current.help}</Help>
		{/if}
	</div>

	<div class="flex items-center gap-2">
		<p class="glass mr-2 flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-fg-muted" role="status">
			<span class="size-2 shrink-0 rounded-full {status.tone}" aria-hidden="true"></span>
			{status.label}
		</p>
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
