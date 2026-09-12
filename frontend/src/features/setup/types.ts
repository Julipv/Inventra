export type SetupStep =
	| "WELCOME"
	| "NODE_TYPE"
	| "MASTER"
	| "SECONDARY"
	| "ADMIN"
	| "SUMMARY";

export type NodeRole = "MASTER" | "SECONDARY";

export interface SetupData {
	nodeRole?: NodeRole;

	masterUrl?: string;
	masterEndpoint?: string;

	nodeId?: string;
	nodeName?: string;

	nodeToken?: string;

	companyName?: string;

	adminName?: string;

	adminEmail?: string;

	adminPassword?: string;

	admin?: { id: string; email: string; name: string };
}

export interface SetupState {
	step: SetupStep;

	data: SetupData;
}