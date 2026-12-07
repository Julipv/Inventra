import type { Product, ProductUnit } from "$lib/api/products";

export interface CartLine {
  productId: string;
  name: string;
  unit: ProductUnit;
  unitPrice: number;
  quantity: number;
  stock: number;
  /** Descuento de la línea en pesos; nunca supera lo que vale la línea. */
  discount?: number;
}

export interface Cart {
  // Una clave por venta: reintentar el mismo carrito nunca duplica la venta en el servidor.
  idempotencyKey: string | null;
  // Tras un envío, cambiar el carrito exige clave nueva: el servidor devolvería la venta anterior.
  submitAttempted: boolean;
  lines: CartLine[];
}

const QUICK_CASH_STEPS = [1000, 2000, 5000, 10000, 20000, 50000];

const round2 = (n: number) => Math.round(n * 100) / 100;

export const emptyCart = (): Cart => ({ idempotencyKey: null, submitAttempted: false, lines: [] });

function withLines(cart: Cart, lines: CartLine[]): Cart {
  if (lines.length === 0) return emptyCart();
  const keep = cart.idempotencyKey && !cart.submitAttempted;
  return { idempotencyKey: keep ? cart.idempotencyKey : crypto.randomUUID(), submitAttempted: false, lines };
}

export const markSubmitted = (cart: Cart): Cart => ({ ...cart, submitAttempted: true });

// Un 4xx es definitivo: el servidor no creo la venta, asi que la clave puede renovarse ya.
export const rejectSubmit = (cart: Cart): Cart => ({
  ...cart,
  idempotencyKey: crypto.randomUUID(),
  submitAttempted: false,
});

export const stockOf = (product: Product) =>
  (product.stocks ?? []).reduce((sum, s) => sum + Number(s.quantity), 0);

// Al recargar el catálogo, las líneas toman el stock actual (otra caja pudo vender mientras tanto).
export const refreshStock = (cart: Cart, products: Product[]): Cart => ({
  ...cart,
  lines: cart.lines.map((line) => {
    const product = products.find((p) => p.id === line.productId);
    return product ? { ...line, stock: stockOf(product) } : line;
  }),
});

export function addProduct(cart: Cart, product: Product): Cart {
  const stock = stockOf(product);
  if (stock <= 0) return cart;
  const existing = cart.lines.find((l) => l.productId === product.id);
  if (existing) return setQty(cart, product.id, existing.quantity + 1);
  const line: CartLine = {
    productId: product.id,
    name: product.name,
    unit: product.unit,
    unitPrice: Number(product.price),
    quantity: Math.min(1, stock),
    stock,
  };
  return withLines(cart, [...cart.lines, line]);
}

export function setQty(cart: Cart, productId: string, qty: number): Cart {
  const line = cart.lines.find((l) => l.productId === productId);
  const quantity = Math.min(round2(qty), line?.stock ?? 0);
  if (!line || !(quantity > 0) || quantity === line.quantity) return cart;
  // Si baja la cantidad, el descuento no puede quedar mayor que la línea.
  const discount = Math.min(line.discount ?? 0, round2(line.unitPrice * quantity));
  return withLines(cart, cart.lines.map((l) => (l === line ? { ...l, quantity, discount } : l)));
}

export const lineGross = (line: CartLine) => round2(line.unitPrice * line.quantity);
export const lineTotal = (line: CartLine) => round2(lineGross(line) - (line.discount ?? 0));

export function setDiscount(cart: Cart, productId: string, amount: number): Cart {
  const line = cart.lines.find((l) => l.productId === productId);
  if (!line) return cart;
  const discount = Number.isFinite(amount) ? Math.min(Math.max(0, round2(amount)), lineGross(line)) : 0;
  if (discount === (line.discount ?? 0)) return cart;
  return withLines(cart, cart.lines.map((l) => (l === line ? { ...l, discount } : l)));
}

export const removeLine = (cart: Cart, productId: string): Cart =>
  withLines(cart, cart.lines.filter((l) => l.productId !== productId));

export const totals = (cart: Cart) => ({
  subtotal: round2(cart.lines.reduce((sum, l) => sum + lineTotal(l), 0)),
  discount: round2(cart.lines.reduce((sum, l) => sum + (l.discount ?? 0), 0)),
  items: cart.lines.length,
});

export function findByCode(products: Product[], code: string): Product | undefined {
  const needle = code.trim().toLowerCase();
  return needle ? products.find((p) => p.code.toLowerCase() === needle) : undefined;
}

export const quickCashAmounts = (total: number) => [
  ...new Set([total, ...QUICK_CASH_STEPS.map((step) => Math.ceil(total / step) * step)]),
];
