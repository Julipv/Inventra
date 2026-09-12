export type NodeRole = "MASTER" | "SECONDARY";

export interface AppConfig {
	installed: boolean;

	nodeRole?: NodeRole;

	masterUrl?: string;

	nodeId?: string;

	nodeToken?: string;

	companyName?: string;

	version: string;
}