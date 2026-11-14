import type { NodeRole } from "$lib/api/network";

export interface AppConfig {
	installed: boolean;
	nodeRole: NodeRole | null;
	apiBaseUrl: string;
	nodeId: string | null;
	nodeToken: string | null;
	nodeName: string | null;
	version: string;
}
