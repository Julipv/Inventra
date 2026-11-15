const { z } = require('zod');

const countSchema = z.object({
  items: z.array(z.object({
    productId: z.uuid(),
    physicalQuantity: z.number().min(0),
  })).min(1, 'Debe incluir al menos un producto en el conteo').max(1000, 'El conteo no puede incluir más de 1000 ítems'),
  notes: z.string().max(500).optional(),
});

module.exports = { countSchema };
