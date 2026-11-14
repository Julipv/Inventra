const { z } = require('zod');

const movementSchema = z.object({
  product_id: z.string(),
  type: z.enum(['PURCHASE', 'SALE', 'LOSS', 'DAMAGE', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT']),
  quantity: z.number().positive().max(100000),
  unit_price: z.number().min(0).optional(),
  notes: z.string().max(500).optional(),
});

module.exports = { movementSchema };
