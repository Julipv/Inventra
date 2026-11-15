<script lang="ts">
	import logo from "$lib/assets/logo/logo.png";
	import Button from "$lib/components/ui/Button.svelte";
	import { setupService } from "../services/setup.service";
</script>

<div class="grid justify-items-center gap-6 py-8 text-center">
	<img src={logo} alt="" class="size-20 object-contain" draggable="false" />
	<div class="grid gap-2">
		<h1 class="text-3xl font-semibold tracking-tight">Bienvenido a Inventra</h1>
		<p class="max-w-md text-fg-muted">Antes de empezar hay que configurar este equipo. Solo se hace una vez.</p>
	</div>
	<Button variant="primary" class="min-h-12 px-8" onclick={() => setupService.next("NODE_TYPE")}>Comenzar</Button>
</div>
