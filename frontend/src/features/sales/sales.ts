import { errorMessage } from "$lib/format";
import { ApiError } from "$lib/api/client";
import type { ReturnedItem, Sale } from "$lib/api/sales";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

type Refundable = Pick<ReturnedItem, "quantity" | "lineTotal" | "taxAmount" | "returnedQuantity" | "returnedAmount" | "returnedTaxAmount">;

export const remaining = (item: Pick<ReturnedItem, "quantity" | "returnedQuantity">) =>
  round2(Number(item.quantity) - item.returnedQuantity);

// Misma regla del servidor: la última devolución de la linea toma el resto para que los reintegros sumen exacto.
export function refundPreview(item: Refundable, quantity: number) {
  const sold = Number(item.quantity);
  const isLast = round2(item.returnedQuantity + quantity) === sold;
  const share = (amount: number | string, returned: number) =>
    round2(isLast ? Number(amount) - returned : (Number(amount) * quantity) / sold);
  return { amount: share(item.lineTotal, item.returnedAmount), taxAmount: share(item.taxAmount, item.returnedTaxAmount) };
}

export const saleStatus = (sale: Pick<Sale, "status" | "_count">) =>
  sale.status === "COMPLETED" && sale._count.returns > 0 ? "PARTIAL_RETURN" : sale.status;

const ACTION_ERRORS: Record<string, string> = {
  SALE_NOT_VOIDABLE: "La venta ya fue anulada o tiene devoluciones. Revisa el detalle actualizado.",
  CASH_SESSION_CLOSED: "La caja de esta venta ya se cerró: no se puede anular. Registra una devolución.",
  CASH_SESSION_REQUIRED: "Abre tu caja antes de hacer un reintegro en efectivo.",
  RETURN_EXCEEDS_SOLD: "Ya se devolvió parte de estas líneas. Revisa las cantidades disponibles.",
};

export const actionError = (err: unknown, fallback: string) =>
  (err instanceof ApiError && err.code && ACTION_ERRORS[err.code]) || errorMessage(err, fallback);
