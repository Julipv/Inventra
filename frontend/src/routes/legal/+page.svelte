<script lang="ts">
	import { ArrowLeft, Printer } from "@lucide/svelte";
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import LegalDocuments from "$features/legal/LegalDocuments.svelte";
	import { CREDIT } from "$features/legal/legal";
</script>

<main class="h-dvh overflow-y-auto bg-bg p-4 text-fg sm:p-8 print:h-auto print:overflow-visible print:p-0">
	<div class="mx-auto grid max-w-3xl gap-8">
		<header class="flex flex-wrap items-center justify-between gap-4">
			<div class="flex items-center gap-3">
				<img src={logo} alt="" class="size-10 object-contain" draggable="false" />
				<h1 class="text-xl font-semibold tracking-tight">Información legal de Inventra</h1>
			</div>
			<div class="flex gap-2 print:hidden">
				<Button variant="ghost" onclick={() => history.back()}>
					<ArrowLeft size={18} aria-hidden="true" />
					Volver
				</Button>
				<Button onclick={() => window.print()}>
					<Printer size={18} aria-hidden="true" />
					Imprimir
				</Button>
			</div>
		</header>

		<LegalDocuments />

		<p class="border-t border-border pt-4 text-xs text-fg-muted">{CREDIT}</p>
	</div>
</main>
