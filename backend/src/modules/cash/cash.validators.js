const { z } = require('zod');
const { round2 } = require('../sales/sales.validators');

const amount = z.number().min(0).max(999999999).transform(round2);

const openSchema = z.object({
  openingAmount: amount,
  notes: z.string().max(500).optional(),
});

const closeSchema = z.object({
  countedCash: amount,
  notes: z.string().max(500).optional(),
});

const listQuerySchema = z.object({
  status: z.enum(['OPEN', 'CLOSED']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.uuid().optional(),
});

module.exports = { openSchema, closeSchema, listQuerySchema };
