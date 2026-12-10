import {
	Archive,
	BarChart3,
	Boxes,
	Building2,
	Contact,
	Truck,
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
import { HELP } from "$lib/help";
import type { Pathname } from "$app/types";

type Role = AuthUser["role"];

export type NavGroup = "Vender" | "Inventario" | "Análisis" | "Administración";

export interface NavItem {
	href: Pathname;
	/** Sección del menú; sin grupo va arriba, solo (Inicio). */
	group?: NavGroup;
	label: string;
	icon: typeof LayoutDashboard;
	/** Sin `roles`, la entrada es visible para todos. */
	roles?: Role[];
	/** Nombre corto para el dock cuando el label no cabe. */
	short?: string;
	/** Qué es y para qué sirve la pantalla; se muestra en el "?" del encabezado. */
	help: string;
	/** Guía paso a paso en la web (enlace dentro del "?"). */
	guide?: string;
}

export const SALE_ROLES: Role[] = ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA"];
export const MANAGER_ROLES: Role[] = ["ADMIN", "SUPERVISOR"];
export const ADMIN_ROLES: Role[] = ["ADMIN"];

export const hasRole = (roles: Role[], role: Role | undefined) => role !== undefined && roles.includes(role);

export const NAV_ITEMS: NavItem[] = [
	{ href: "/dashboard", label: "Inicio", icon: LayoutDashboard, roles: MANAGER_ROLES, help: "Resumen del día: lo vendido hoy, el valor del inventario y los productos que se están acabando." },
	{ href: "/pos", guide: HELP.sell, group: "Vender", label: "Punto de venta", short: "Vender", icon: ShoppingCart, roles: SALE_ROLES, help: "Aquí se cobra. Busca o escanea productos, ajusta cantidades, aplica descuentos y elige el medio de pago (Crédito deja la venta fiada a un cliente). Necesitas una caja abierta para vender." },
	{ href: "/sales", guide: HELP.receipts, group: "Vender", label: "Ventas", icon: Receipt, roles: SALE_ROLES, help: "Historial de ventas. Puedes ver el detalle de cada una y registrar una devolución." },
	{ href: "/customers", guide: HELP.credit, group: "Vender", label: "Clientes", icon: Contact, roles: SALE_ROLES, help: "Personas y empresas que te compran. Agrégalas aquí o con \"Nuevo cliente\" al cobrar; su nombre y documento salen en el comprobante de la venta." },
	{ href: "/cash", group: "Vender", label: "Cajas", icon: Vault, roles: MANAGER_ROLES, help: "Apertura y cierre de caja de cada cajero. Al cerrar se compara el efectivo contado con el esperado." },
	{ href: "/products", guide: HELP.products, group: "Inventario", label: "Productos", icon: Package, help: "Catálogo: nombre, código, precio, IVA y unidad. Las cantidades no se cambian aquí sino en Inventario." },
	{ href: "/inventory", guide: HELP.stockEntry, group: "Inventario", label: "Inventario", icon: Boxes, roles: ["ADMIN", "SUPERVISOR", "CASHIER", "WORKER"], help: "Cuánto hay de cada producto. Usa + cuando entra mercancía, − cuando sale algo sin venderse (vencido, dañado, perdido) y el lápiz para corregir después de contar. Las ventas descuentan solas." },
	{ href: "/providers", guide: HELP.providers, group: "Inventario", label: "Proveedores", icon: Truck, roles: MANAGER_ROLES, help: "Quienes te surten mercancía. Asígnalos a cada producto para saber a quién pedir cuando se acabe." },
	{ href: "/reports", group: "Análisis", label: "Reportes", icon: BarChart3, roles: MANAGER_ROLES, help: "Ventas por día, IVA por tarifa, productos más vendidos y stock bajo en el periodo que elijas." },
	{ href: "/audit", group: "Análisis", label: "Auditoría", icon: ScrollText, roles: MANAGER_ROLES, help: "Registro de todo lo que mueve el stock y las ventas: quién, qué, cuánto y cuándo. No se puede editar." },
	{ href: "/network", guide: HELP.connectBox, group: "Administración", label: "Red", icon: Network, roles: MANAGER_ROLES, help: "Equipos conectados al computador principal (Master) y estado de la sincronización de ventas hechas sin conexión." },
	{ href: "/users", group: "Administración", label: "Usuarios", icon: Users, roles: ADMIN_ROLES, help: "Personas que usan el sistema y su rol. El rol define qué pantallas y acciones puede usar cada una." },
	{ href: "/company", guide: HELP.mail, group: "Administración", label: "Empresa", icon: Building2, roles: ADMIN_ROLES, help: "Datos que salen en el comprobante y reglas del negocio, como exigir aprobación de movimientos de inventario." },
	{ href: "/backup", guide: HELP.backups, group: "Administración", label: "Respaldo", icon: Archive, roles: ADMIN_ROLES, help: "Copias de seguridad de la base de datos. Haz una antes de actualizar o cambiar de equipo." },
	{ href: "/settings", guide: HELP.cantConnect, group: "Administración", label: "Configuración", short: "Ajustes", icon: Settings, help: "Ajustes de este equipo: conexión con el servidor y tema claro u oscuro. La app abre en pantalla completa: Esc para salir, F11 para volver." },
];

export const NAV_GROUPS: NavGroup[] = ["Vender", "Inventario", "Análisis", "Administración"];

export const navFor = (role: Role | undefined) =>
	NAV_ITEMS.filter((item) => !item.roles || hasRole(item.roles, role));

export const homeFor = (role: Role): Pathname =>
	hasRole(MANAGER_ROLES, role) ? "/dashboard" : hasRole(SALE_ROLES, role) ? "/pos" : "/inventory";

export const isActive = (pathname: string, href: string) =>
	pathname === href || pathname.startsWith(href + "/");
