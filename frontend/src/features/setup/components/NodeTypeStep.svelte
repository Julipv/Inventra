<script lang="ts">
	import { Monitor, Server } from "@lucide/svelte";
	import type { NodeRole } from "$lib/api/network";
	import Button from "$lib/components/ui/Button.svelte";
	import { setupService } from "../services/setup.service";
	import { setupStore } from "../stores/setup.store";

	const OPTIONS = [
		{
			role: "MASTER",
			icon: Server,
			title: "Caja principal",
			text: "Este equipo guarda la base de datos del negocio.",
			features: ["Usuarios y productos", "Inventario", "Sincroniza las demas cajas"],
		},
		{
			role: "SECONDARY",
			icon: Monitor,
			title: "Caja secundaria",
			text: "Se conecta a una caja principal que ya existe.",
			features: ["Ventas y compras", "Sigue vendiendo sin conexion", "Sincroniza sola"],
		},
	] as const;

	function select(nodeRole: NodeRole) {
		setupStore.update((s) => ({ ...s, data: { ...s.data, nodeRole } }));
		setupService.next(nodeRole);
	}
</script>

<div class="grid gap-6">
	<header class="grid gap-1">
		<h1 class="text-2xl font-semibold tracking-tight">Como se usara este equipo?</h1>
		<p class="text-fg-muted">Elige el tipo de instalacion.</p>
	</header>

	<div class="grid gap-3 sm:grid-cols-2">
		{#each OPTIONS as option (option.role)}
			{@const Icon = option.icon}
			<button
				type="button"
				onclick={() => select(option.role)}
				class="grid cursor-pointer content-start gap-3 rounded-xl border border-border bg-bg p-5 text-left transition-colors duration-100 hover:border-accent hover:bg-surface-2"
			>
				<span class="flex items-center gap-2 text-lg font-semibold">
					<Icon size={22} class="text-accent" aria-hidden="true" />
					{option.title}
				</span>
				<span class="text-fg-muted">{option.text}</span>
				<ul class="grid gap-1 text-sm">
					{#each option.features as feature (feature)}
						<li>{feature}</li>
					{/each}
				</ul>
			</button>
		{/each}
	</div>

	<div>
		<Button variant="ghost" onclick={() => setupService.next("WELCOME")}>Atras</Button>
	</div>
</div>
