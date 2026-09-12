export interface StartupStep {
	id: string;
	label: string;
	progress: number;
}

export interface SplashState {
	currentStep: number;
	progress: number;
	finished: boolean;
	steps: StartupStep[];
}