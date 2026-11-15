import type { ProductUnit } from "$lib/api/products";

const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export const formatCOP = (value: number | string) => cop.format(Number(value));

export const UNIT_LABEL: Record<ProductUnit, string> = {
  UNIT: "und",
  KG: "kg",
  BOX: "caja",
  PACK: "paq",
  BUNDLE: "bulto",
};
