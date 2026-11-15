<script lang="ts">
	import Notice from "$lib/components/ui/Notice.svelte";
	import Tabs from "$lib/components/ui/Tabs.svelte";
	import { LEGAL_DOCUMENTS } from "./documents";
	import { DRAFT_NOTICE, LEGAL_VERSION, type LegalDocumentId } from "./legal";

	let { value = $bindable("terminos") }: { value?: LegalDocumentId } = $props();

	const doc = $derived(LEGAL_DOCUMENTS.find((d) => d.id === value) ?? LEGAL_DOCUMENTS[0]);
</script>

<div class="grid gap-6">
	<div class="print:hidden">
		<Tabs tabs={LEGAL_DOCUMENTS} bind:value label="Documentos legales" />
	</div>

	<article class="grid max-w-[70ch] gap-6">
		<header class="grid gap-3">
			<Notice tone="warning">{DRAFT_NOTICE}</Notice>
			<div class="grid gap-1">
				<h2 class="text-2xl font-semibold tracking-tight text-balance">{doc.title}</h2>
				<p class="text-sm text-fg-muted">Versión {LEGAL_VERSION}</p>
			</div>
		</header>

		{#each doc.sections as section (section.heading)}
			<section class="grid gap-2">
				<h3 class="text-lg font-semibold">{section.heading}</h3>
				{#each section.paragraphs as paragraph, i (i)}
					<p class="text-pretty">{paragraph}</p>
				{/each}
			</section>
		{/each}
	</article>
</div>
