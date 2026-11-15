<script lang="ts">
	import type { Snippet } from "svelte";
	import type { Tone } from "$lib/format";

	let { tone = "neutral", children }: { tone?: Tone; children: Snippet } = $props();

	const TONES: Record<Tone, string> = {
		neutral: "bg-surface-2 text-fg-muted",
		success: "bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success",
		warning: "bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-warning",
		danger: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-danger",
	};
</script>

<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap {TONES[tone]}">
	{@render children()}
</span>
