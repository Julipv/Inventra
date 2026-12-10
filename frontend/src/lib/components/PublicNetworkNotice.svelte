<script lang="ts">
	import { onMount } from "svelte";
	import Button from "$lib/components/ui/Button.svelte";
	import HelpLink from "$lib/components/ui/HelpLink.svelte";
	import Notice from "$lib/components/ui/Notice.svelte";
	import { HELP } from "$lib/help";
	import { openNetworkSettings, publicNetworks } from "$lib/services/discovery";

	// Solo avisa: el perfil de red lo cambia la persona, nunca la app.
	let networks = $state<string[]>([]);

	onMount(async () => {
		networks = (await publicNetworks()) ?? [];
	});
</script>

{#if networks.length > 0}
	<div class="grid gap-2">
		<Notice tone="warning">
			Tu red {networks.map((n) => `«${n}»`).join(", ")} está como <b>Pública</b> y Windows bloquea la conexión entre cajas. Cámbiala a
			<b>Privada</b>: Configuración → Red e Internet → Wi-Fi (o Ethernet) → tu red → Tipo de perfil de red → Privada.
		</Notice>
		<Button variant="ghost" class="justify-self-start" onclick={() => openNetworkSettings().catch(() => {})}>Abrir configuración de red</Button>
		<HelpLink href={HELP.publicNetwork} />
	</div>
{/if}
