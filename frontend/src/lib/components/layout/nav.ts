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
	Vault,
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

export const SALE_ROLES: Role[] = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"];
export const MANAGER_ROLES: Role[] = ["ADMIN", "SUPERVISOR"];
export const ADMIN_ROLES: Role[] = ["ADMIN"];

export const hasRole = (roles: Role[], role: Role | undefined) => role !== undefined && roles.includes(role);

export const NAV_ITEMS: NavItem[] = [
	{ href: "/dashboard", label: "Inicio", icon: LayoutDashboard, roles: MANAGER_ROLES },
	{ href: "/pos", label: "Punto de venta", icon: ShoppingCart, roles: SALE_ROLES },
	{ href: "/sales", label: "Ventas", icon: Receipt, roles: SALE_ROLES },
	{ href: "/cash", label: "Cajas", icon: Vault, roles: MANAGER_ROLES },
	{ href: "/products", label: "Productos", icon: Package },
	{ href: "/inventory", label: "Inventario", icon: Boxes, roles: ["ADMIN", "SUPERVISOR", "CASHIER", "WORKER"] },
	{ href: "/reports", label: "Reportes", icon: BarChart3, roles: MANAGER_ROLES },
	{ href: "/audit", label: "Auditoría", icon: ScrollText, roles: MANAGER_ROLES },
	{ href: "/network", label: "Red", icon: Network, roles: MANAGER_ROLES },
	{ href: "/users", label: "Usuarios", icon: Users, roles: ADMIN_ROLES },
	{ href: "/company", label: "Empresa", icon: Building2, roles: ADMIN_ROLES },
	{ href: "/backup", label: "Respaldo", icon: Archive, roles: ADMIN_ROLES },
	{ href: "/settings", label: "Configuración", icon: Settings },
];

export const navFor = (role: Role | undefined) =>
	NAV_ITEMS.filter((item) => !item.roles || hasRole(item.roles, role));

export const homeFor = (role: Role): Pathname =>
	hasRole(MANAGER_ROLES, role) ? "/dashboard" : hasRole(SALE_ROLES, role) ? "/pos" : "/inventory";

export const isActive = (pathname: string, href: string) =>
	pathname === href || pathname.startsWith(href + "/");
