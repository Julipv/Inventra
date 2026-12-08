const { z } = require('zod');

const movementSchema = z.object({
  product_id: z.string(),
  type: z.enum(['PURCHASE', 'SALE', 'LOSS', 'DAMAGE', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT']),
  quantity: z.number().positive().max(100000),
  unit_price: z.number().min(0).max(1000000000).optional(),
  // Solo para entradas por compra: quién trajo la mercancía y si su precio pasa a ser el costo del producto.
  provider_id: z.string().uuid().optional(),
  update_cost: z.boolean().optional(),
  notes: z.string().max(500).optional(),
});

const lastCostSchema = z.object({
  product_id: z.string().uuid(),
  provider_id: z.string().uuid().optional(),
});

module.exports = { movementSchema, lastCostSchema };
