<script lang="ts">
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import { setupStore } from "../stores/setup.store";
</script>

<div class="grid justify-items-center gap-6 py-8 text-center">
	<img src={logo} alt="" class="size-20 object-contain" draggable="false" />
	<div class="grid gap-2">
		<h1 class="text-3xl font-semibold tracking-tight">Bienvenido a Ivystock</h1>
		<p class="max-w-md text-fg-muted">Antes de empezar hay que configurar este equipo. Solo se hace una vez.</p>
	</div>
	<Button variant="primary" class="min-h-12 px-8" onclick={() => setupStore.update((s) => ({ ...s, step: "NODE_TYPE" }))}>Comenzar</Button>
</div>
