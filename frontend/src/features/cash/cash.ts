import { formatCOP } from "$lib/format";

export const cashDifference = (counted: number, expected: number) => Math.round((counted - expected) * 100) / 100;

export const differenceLabel = (difference: number) =>
  difference === 0 ? "Cuadra" : difference > 0 ? `Sobran ${formatCOP(difference)}` : `Faltan ${formatCOP(-difference)}`;

export const differenceTone = (difference: number) => (difference === 0 ? "success" : "warning");

export type ClosedNotice = { text: string; tone: ReturnType<typeof differenceTone> };
