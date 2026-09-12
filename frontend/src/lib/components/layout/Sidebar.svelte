<script lang="ts">
	import { page } from "$app/stores";
	import {
		LayoutDashboard,
		Package,
		ShoppingCart,
		Users,
		Boxes,
		BarChart3,
		Network,
		Building2,
		ScrollText,
		Settings,
		HardDrive,
	} from "@lucide/svelte";
	import { authStore } from "$lib/stores/auth.store";

	$: user = $authStore.user;

	type Item = {
		href: string;
		label: string;
		icon: typeof LayoutDashboard;
		roles?: string[];
	};

	const items: Item[] = [
		{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
		{ href: "/pos", label: "POS", icon: ShoppingCart, roles: ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"] },
		{ href: "/products", label: "Productos", icon: Package },
		{ href: "/inventory", label: "Inventario", icon: Boxes },
		{ href: "/sales", label: "Ventas", icon: BarChart3 },
		{ href: "/users", label: "Usuarios", icon: Users, roles: ["ADMIN"] },
		{ href: "/network", label: "Red", icon: Network, roles: ["ADMIN", "SUPERVISOR"] },
		{ href: "/reports", label: "Reportes", icon: BarChart3, roles: ["ADMIN", "SUPERVISOR"] },
		{ href: "/audit", label: "Auditoria", icon: ScrollText, roles: ["ADMIN", "SUPERVISOR"] },
		{ href: "/company", label: "Empresa", icon: Building2, roles: ["ADMIN"] },
		{ href: "/backup", label: "Respaldo", icon: HardDrive, roles: ["ADMIN"] },
		{ href: "/settings", label: "Configuracion", icon: Settings },
	];

	$: visibleItems = items.filter((it) => {
		if (!it.roles) return true;
		return user && it.roles.includes(user.role);
	});

	function isActive(href: string) {
		return $page.url.pathname === href || $page.url.pathname.startsWith(href + "/");
	}
</script>

<aside>
	<div class="brand">
		<div class="brand-icon">I</div>
		<div>
			<strong>Inventra</strong>
			<span>Inventory</span>
		</div>
	</div>

	<nav>
		{#each visibleItems as item}
			<a href={item.href} class:active={isActive(item.href)}>
				<svelte:component this={item.icon} size={18} />
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>

	{#if user}
		<div class="me">
			<div class="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
			<div class="meta">
				<strong>{user.name}</strong>
				<small>{user.role}</small>
			</div>
		</div>
	{/if}
</aside>

<style>
	aside {
		width: 240px;
		flex-shrink: 0;
		background: #0b0d12;
		border-right: 1px solid rgba(255, 255, 255, 0.05);
		display: flex;
		flex-direction: column;
		padding: 18px 14px;
		gap: 22px;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 8px;
	}

	.brand-icon {
		width: 36px;
		height: 36px;
		border-radius: 9px;
		background: linear-gradient(135deg, #22c55e, #16a34a);
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		font-weight: 700;
	}

	.brand strong {
		display: block;
		font-size: 1rem;
		line-height: 1.1;
	}

	.brand span {
		font-size: 0.7rem;
		color: #94a3b8;
	}

	nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
		flex: 1;
		overflow-y: auto;
	}

	a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 12px;
		border-radius: 9px;
		color: #cbd5e1;
		text-decoration: none;
		font-size: 0.92rem;
		transition: background 0.1s;
	}

	a:hover {
		background: rgba(255, 255, 255, 0.04);
	}

	a.active {
		background: rgba(34, 197, 94, 0.12);
		color: #86efac;
	}

	.me {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px;
		border-top: 1px solid rgba(255, 255, 255, 0.05);
	}

	.avatar {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: rgba(34, 197, 94, 0.2);
		color: #86efac;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 600;
	}

	.meta {
		display: flex;
		flex-direction: column;
	}

	.meta strong {
		font-size: 0.85rem;
	}

	.meta small {
		color: #94a3b8;
		font-size: 0.72rem;
	}
</style>
