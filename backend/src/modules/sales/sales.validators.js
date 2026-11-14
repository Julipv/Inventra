const { z } = require('zod');
const AppError = require('../../core/errors/AppError');

const PAYMENT_METHODS = ['CASH', 'CARD', 'TRANSFER', 'MIXED', 'OTHER'];

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const saleSchema = z.object({
  items: z.array(z.object({
    productId: z.uuid(),
    quantity: z.number().positive().max(100000).multipleOf(0.01, 'La cantidad admite máximo 2 decimales'),
  })).min(1, 'La venta debe incluir al menos un producto').max(100, 'La venta no puede incluir más de 100 productos'),
  payment_method: z.enum(PAYMENT_METHODS).default('CASH'),
  customer_id: z.string().nullish(),
  idempotency_key: z.string().min(8).max(100).optional(),
  paid_amount: z.number().min(0).optional().transform((value) => value === undefined ? value : round2(value)),
  notes: z.string().max(500).optional(),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const mergeItems = (items) => {
  const quantities = new Map();
  for (const { productId, quantity } of items) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
};

const computeTotals = (lines, paymentMethod, paidAmount) => {
  const subtotal = round2(lines.reduce((sum, { quantity, unitPrice }) => sum + quantity * unitPrice, 0));
  if (paymentMethod !== 'CASH') {
    return { subtotal, total: subtotal, paidAmount: subtotal, changeAmount: 0 };
  }
  const paid = paidAmount ?? subtotal;
  if (paid < subtotal) {
    throw new AppError('El pago es insuficiente', 400, 'PAID_INSUFFICIENT');
  }
  return { subtotal, total: subtotal, paidAmount: paid, changeAmount: round2(paid - subtotal) };
};

module.exports = { round2, saleSchema, listQuerySchema, mergeItems, computeTotals };
