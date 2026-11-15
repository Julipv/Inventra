<script lang="ts">
	import type { Snippet } from "svelte";
	import type { Tone } from "$lib/format";

	let { tone = "danger", children }: { tone?: Exclude<Tone, "neutral">; children: Snippet } = $props();

	const TONES = {
		danger: "border-danger text-danger",
		warning: "border-warning text-warning",
		success: "border-success text-success",
	};
</script>

<p role={tone === "danger" ? "alert" : "status"} class="rounded-2xl border bg-surface-2 px-4 py-3 font-medium {TONES[tone]}">
	{@render children()}
</p>
