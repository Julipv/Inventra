import type { NodeRole } from "$lib/api/network";

export type SetupStep =
	| "WELCOME"
	| "NODE_TYPE"
	| "MASTER"
	| "SECONDARY"
	| "SUMMARY";

export interface SetupData {
	nodeRole?: NodeRole;
	companyName?: string;
	nodeName?: string;
}

export interface SetupState {
	step: SetupStep;
	data: SetupData;
}
