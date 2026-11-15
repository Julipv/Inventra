import type { NewMovementType } from "$lib/api/inventory";

export type Direction = "in" | "out" | "set";

export interface Reason {
  direction: "in" | "out";
  type: NewMovementType;
  label: string;
  hint: string;
}

// Motivos en el lenguaje del local; cada uno dice si suma o resta.
export const REASONS: Reason[] = [
  { direction: "in", type: "PURCHASE", label: "Llegó mercancía", hint: "Compra o pedido del proveedor. Suma al stock." },
  { direction: "in", type: "RETURN", label: "Devolución de cliente", hint: "El producto vuelve al estante. Suma al stock." },
  { direction: "in", type: "ADJUSTMENT_IN", label: "Ajuste a favor", hint: "Apareció mercancía que no estaba registrada. Suma al stock." },
  { direction: "out", type: "LOSS", label: "Vencido o perdido", hint: "Se venció, se perdió o se lo robaron. Resta del stock." },
  { direction: "out", type: "DAMAGE", label: "Dañado", hint: "Se rompió o no se puede vender. Resta del stock." },
  { direction: "out", type: "ADJUSTMENT_OUT", label: "Ajuste en contra", hint: "Había menos de lo registrado. Resta del stock." },
];

// Tipos que nunca pasan por aprobación (espejo de MOVEMENT_TYPES_REQUIRING_APPROVAL del backend).
export const ALWAYS_APPLIES: NewMovementType[] = ["PURCHASE", "RETURN"];

// Espejo de MOVEMENT_CREATE_ROLES del backend.
export const reasonsFor = (direction: Direction, role: string | undefined) =>
  REASONS.filter(
    (r) => r.direction === direction && (role !== "BILLETERA" || r.type === "PURCHASE") && (role !== "WORKER" || r.type !== "RETURN"),
  );

// Espejo de resolveMovementStatus del backend: solo informa, el servidor decide.
export const appliesNow = ({ type, autoApplies, firstLoad }: { type: NewMovementType; autoApplies: boolean; firstLoad: boolean }) =>
  autoApplies || ALWAYS_APPLIES.includes(type) || (firstLoad && REASONS.some((r) => r.type === type && r.direction === "in"));

export function previewStock(current: number, amount: number | null, direction: Direction) {
  const qty = amount ?? 0;
  const after = direction === "set" ? qty : direction === "in" ? current + qty : current - qty;
  const change = after - current;
  return { after, change, valid: amount != null && amount >= 0 && change !== 0 && after >= 0 && (direction === "set" || qty > 0) };
}
