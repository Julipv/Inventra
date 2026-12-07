<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { ChevronDown, LogOut } from "@lucide/svelte";
	import { ROLE_LABEL } from "$lib/format";
	import { authStore } from "$lib/stores/auth.store";

	const user = $derived($authStore.user);

	async function logout() {
		await authStore.logout();
		goto(resolve("/login"));
	}
</script>

{#if user}
	<button
		type="button"
		popovertarget="user-menu"
		class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg pr-2 pl-1.5 hover:bg-surface-2"
	>
		<span
			class="grid size-8 place-items-center rounded-full bg-surface-2 text-sm font-semibold text-fg"
			aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span
		>
		<span class="flex flex-col items-start text-left leading-tight">
			<span class="text-sm font-medium text-fg">{user.name}</span>
			<span class="text-xs text-fg-muted">{ROLE_LABEL[user.role]}</span>
		</span>
		<ChevronDown size={16} aria-hidden="true" class="text-fg-muted" />
	</button>

	<div
		id="user-menu"
		popover
		class="menu glass fixed top-14 right-6 left-auto m-0 w-60 rounded-xl border border-border p-2 text-fg shadow-float"
	>
		<p class="grid px-3 pt-2 pb-3 text-sm"><span class="font-medium">@{user.username}</span><span class="truncate text-fg-muted">{user.email}</span></p>
		<button
			type="button"
			onclick={logout}
			class="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-base text-danger hover:bg-surface-2"
		>
			<LogOut size={20} aria-hidden="true" />
			Cerrar sesión
		</button>
	</div>
{/if}

<style>
	.menu:popover-open {
		opacity: 1;
		transform: none;
		transition:
			opacity 120ms ease-out,
			transform 120ms ease-out;

		@starting-style {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
</style>
