<script lang="ts">
	import { openExternal } from "$lib/help";

	let { href, label = "¿Necesitas ayuda? Ver el paso a paso", class: className = "" }: { href: string; label?: string; class?: string } = $props();
</script>

<!-- Enlace discreto a la guía de la web; se abre en el navegador. -->
<button
	type="button"
	class="cursor-pointer justify-self-start text-left text-sm text-fg-muted underline underline-offset-4 hover:text-accent {className}"
	onclick={() => openExternal(href)}
>
	{label}
</button>
