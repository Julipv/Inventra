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

<div bind:this={list} role="tablist" aria-label={label} tabindex="-1" {onkeydown} class="flex gap-1 border-b border-border">
	{#each tabs as tab (tab.id)}
		{@const selected = tab.id === value}
		<button
			type="button"
			role="tab"
			aria-selected={selected}
			tabindex={selected ? 0 : -1}
			onclick={() => (value = tab.id)}
			class="-mb-px flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 text-base transition-colors duration-100 {selected
				? 'border-accent font-semibold text-fg'
				: 'border-transparent text-fg-muted hover:text-fg'}"
		>
			{tab.label}
			{#if tab.count}
				<span class="rounded-full bg-surface-2 px-2 text-xs text-fg tabular-nums">{tab.count}</span>
			{/if}
		</button>
	{/each}
</div>
