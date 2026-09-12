export type StepStatus = "completed" | "current" | "pending";

export interface Step {
	id: string;
	title: string;
	description?: string;
}

export interface StepperProps {
	steps: Step[];
	currentStep: number;
}