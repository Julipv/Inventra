import { invoke, isTauri } from "@tauri-apps/api/core";

/** Guías paso a paso de la web. Los ids (#…) son los de Ivystock_website/tools/ayuda-contenido.mjs. */
const BASE = "https://ivystock.julianaparra.me/ayuda";

export const HELP = {
	index: `${BASE}/`,
	install: `${BASE}/instalar/`,
	setup: `${BASE}/primera-configuracion/#crear-empresa`,
	connectBox: `${BASE}/cajas-secundarias/#conectar`,
	connectManual: `${BASE}/cajas-secundarias/#manual`,
	cantConnect: `${BASE}/cajas-secundarias/#no-conecta`,
	publicNetwork: `${BASE}/red-privada/#cambiar-a-privada`,
	ports: `${BASE}/puertos/#cambiar-puerto`,
	sell: `${BASE}/vender/`,
	scanner: `${BASE}/vender/#lector`,
	receipts: `${BASE}/comprobantes/`,
	print: `${BASE}/comprobantes/#imprimir`,
	credit: `${BASE}/clientes-fiado/`,
	inventory: `${BASE}/productos-inventario/`,
	stockEntry: `${BASE}/productos-inventario/#entrada`,
	products: `${BASE}/productos-inventario/#productos`,
	providers: `${BASE}/productos-inventario/#proveedores`,
	mail: `${BASE}/correo/#que-es`,
	backups: `${BASE}/respaldos/`,
	recover: `${BASE}/recuperar-acceso/#ya-tiene-empresa`,
	update: `${BASE}/actualizar/`,
	uninstall: `${BASE}/desinstalar/`,
} as const;

/** Abre una página en el navegador de Windows (no dentro de la app). */
export function openExternal(url: string): void {
	if (isTauri()) invoke("plugin:opener|open_url", { url }).catch(() => window.open(url, "_blank"));
	else window.open(url, "_blank", "noopener");
}
