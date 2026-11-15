<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Search } from "@lucide/svelte";
	import { authStore } from "$lib/stores/auth.store";
	import { navFor, type NavItem } from "./nav";

	let open = $state(false);
	let query = $state("");
	let index = $state(0);
	let dialog: HTMLDialogElement;

	const normalize = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
	const results = $derived(
		navFor($authStore.user?.role).filter((i) => normalize(`${i.label} ${i.help}`).includes(normalize(query.trim()))),
	);

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	function show() {
		query = "";
		index = 0;
		open = true;
	}

	function go(item: NavItem | undefined) {
		if (!item) return;
		open = false;
		goto(resolve(item.href));
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const step = event.key === "ArrowDown" ? 1 : -1;
			index = (index + step + results.length) % Math.max(results.length, 1);
		} else if (event.key === "Enter") {
			event.preventDefault();
			go(results[index]);
		}
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
			e.preventDefault();
			show();
		}
	}}
/>

<button
	type="button"
	onclick={show}
	class="glass flex min-h-11 w-72 cursor-pointer items-center gap-3 rounded-full border border-border px-4 text-sm text-fg-muted transition-colors hover:text-fg"
>
	<Search size={16} aria-hidden="true" />
	<span class="flex-1 text-left">Ir a…</span>
	<kbd class="rounded-md border border-border px-1.5 text-xs">Ctrl K</kbd>
</button>

<dialog
	bind:this={dialog}
	onclose={() => (open = false)}
	aria-label="Ir a una pantalla"
	class="palette glass m-auto mt-[15vh] w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-border p-0 text-fg shadow-float"
>
	<div class="flex items-center gap-3 border-b border-border px-5">
		<Search size={18} aria-hidden="true" class="text-fg-muted" />
		<!-- svelte-ignore a11y_autofocus -->
		<input
			bind:value={query}
			oninput={() => (index = 0)}
			{onkeydown}
			autofocus
			placeholder="¿A dónde quieres ir? (ventas, caja, stock…)"
			aria-label="Buscar pantalla"
			class="min-h-14 flex-1 bg-transparent text-base outline-none"
		/>
	</div>
	<ul class="max-h-80 overflow-y-auto p-2">
		{#each results as item, i (item.href)}
			<li>
				<button
					type="button"
					onclick={() => go(item)}
					onmouseenter={() => (index = i)}
					class="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left {i === index ? 'bg-surface-2' : ''}"
				>
					<span class="grid size-9 shrink-0 place-items-center rounded-full {i === index ? 'bg-accent text-accent-contrast' : 'bg-surface-2 text-fg-muted'}">
						<item.icon size={18} aria-hidden="true" />
					</span>
					<span class="min-w-0">
						<span class="block font-medium">{item.label}</span>
						<span class="block truncate text-sm text-fg-muted">{item.help}</span>
					</span>
				</button>
			</li>
		{:else}
			<li class="px-3 py-6 text-center text-fg-muted">No hay pantallas que coincidan</li>
		{/each}
	</ul>
</dialog>

<style>
	.palette::backdrop {
		background: rgb(5 8 12 / 0.5);
		backdrop-filter: blur(4px);
	}
</style>
