<script lang="ts" generics="T extends string">
	type Tab = { id: T; label: string; count?: number };

	let { tabs, value = $bindable(), label }: { tabs: Tab[]; value: T; label: string } = $props();

	let list: HTMLDivElement;

	function onkeydown(event: KeyboardEvent) {
		const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
		if (!step) return;
		const index = (tabs.findIndex((t) => t.id === value) + step + tabs.length) % tabs.length;
		value = tabs[index].id;
		list.querySelectorAll<HTMLButtonElement>("[role=tab]")[index].focus();
	}
</script>

<div bind:this={list} role="tablist" aria-label={label} tabindex="-1" {onkeydown} class="glass inline-flex gap-1 rounded-full border border-border p-1">
	{#each tabs as tab (tab.id)}
		{@const selected = tab.id === value}
		<button
			type="button"
			role="tab"
			aria-selected={selected}
			tabindex={selected ? 0 : -1}
			onclick={() => (value = tab.id)}
			class="flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm transition-colors duration-150 {selected
				? 'bg-accent font-semibold text-accent-contrast'
				: 'text-fg-muted hover:text-fg'}"
		>
			{tab.label}
			{#if tab.count}
				<span class="rounded-full bg-[color-mix(in_srgb,currentColor_18%,transparent)] px-2 text-xs tabular-nums">{tab.count}</span>
			{/if}
		</button>
	{/each}
</div>
