const { z } = require('zod');
const { nameField, blankToNull } = require('../../core/validation/fields');
const { TAX_RATES } = require('../sales/sales.validators');

// Debe coincidir con el enum ProductUnit definido en prisma/schema.prisma.
const productFields = z.object({
  name: nameField,
  code: z.string().trim().min(2).max(40),
  unit: z.enum(['UNIT', 'KG', 'BOX', 'BUNDLE', 'PACK']),
  price: z.number().min(0).max(1e9),
  taxRate: z.number().refine((rate) => TAX_RATES.includes(rate), 'La tarifa de IVA debe ser 0, 5 o 19'),
  category: blankToNull(z.string().trim().max(80).nullish()),
  // Costo de compra por unidad y existencia mínima: opcionales, null los borra.
  cost: z.number().min(0).max(1e9).nullish(),
  minStock: z.number().min(0).max(1e9).nullish(),
});

const providerIdField = blankToNull(z.string().nullish());

const productCreateSchema = productFields.extend({
  price: productFields.shape.price.default(0),
  taxRate: productFields.shape.taxRate.default(19),
  providerId: providerIdField,
});

const productUpdateSchema = productFields.partial().extend({
  providerId: providerIdField,
  isActive: z.boolean().optional(),
});

module.exports = { productCreateSchema, productUpdateSchema };
