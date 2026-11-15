import {
	Archive,
	BarChart3,
	Boxes,
	Building2,
	LayoutDashboard,
	Network,
	Package,
	Receipt,
	ScrollText,
	Settings,
	ShoppingCart,
	Users,
} from "@lucide/svelte";
import type { AuthUser } from "$lib/api/auth";
import type { Pathname } from "$app/types";

type Role = AuthUser["role"];

export interface NavItem {
	href: Pathname;
	label: string;
	icon: typeof LayoutDashboard;
	/** Sin `roles`, la entrada es visible para todos. */
	roles?: Role[];
}

const SALES: Role[] = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"];
const MANAGERS: Role[] = ["ADMIN", "SUPERVISOR"];
const ADMIN: Role[] = ["ADMIN"];

export const NAV_ITEMS: NavItem[] = [
	{ href: "/dashboard", label: "Inicio", icon: LayoutDashboard },
	{ href: "/pos", label: "Punto de venta", icon: ShoppingCart, roles: SALES },
	{ href: "/sales", label: "Ventas", icon: Receipt, roles: SALES },
	{ href: "/products", label: "Productos", icon: Package },
	{ href: "/inventory", label: "Inventario", icon: Boxes, roles: ["ADMIN", "SUPERVISOR", "CASHIER", "WORKER"] },
	{ href: "/reports", label: "Reportes", icon: BarChart3, roles: MANAGERS },
	{ href: "/audit", label: "Auditoría", icon: ScrollText, roles: MANAGERS },
	{ href: "/network", label: "Red", icon: Network, roles: MANAGERS },
	{ href: "/users", label: "Usuarios", icon: Users, roles: ADMIN },
	{ href: "/company", label: "Empresa", icon: Building2, roles: ADMIN },
	{ href: "/backup", label: "Respaldo", icon: Archive, roles: ADMIN },
	{ href: "/settings", label: "Configuración", icon: Settings },
];

export const navFor = (role: Role | undefined) =>
	NAV_ITEMS.filter((item) => !item.roles || (role !== undefined && item.roles.includes(role)));

export const isActive = (pathname: string, href: string) =>
	pathname === href || pathname.startsWith(href + "/");
