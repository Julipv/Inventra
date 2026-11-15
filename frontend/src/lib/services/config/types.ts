import type { NodeRole } from "$lib/api/network";

export interface AppConfig {
	installed: boolean;
	nodeRole: NodeRole | null;
	apiBaseUrl: string;
	nodeId: string | null;
	nodeToken: string | null;
	/** Identificador de la Master emparejada (anuncio en la red local). */
	masterId: string | null;
	nodeName: string | null;
	version: string;
}
