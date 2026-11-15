<script lang="ts">
	import { resolve } from "$app/paths";
	import Watermark from "./Watermark.svelte";
</script>

<footer class="grid justify-items-center gap-1 text-center">
	<a
		href={resolve("/legal")}
		class="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
	>
		Términos, licencia y privacidad
	</a>
	<Watermark />
</footer>
