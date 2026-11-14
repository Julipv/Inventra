// src/modules/products/products.validators.js

const { z } = require('zod');
const { nameField } = require('../../core/validation/fields');

// Debe coincidir con el enum ProductUnit definido en prisma/schema.prisma.
const productFields = z.object({
  name: nameField,
  code: z.string().trim().min(2).max(40),
  unit: z.enum(['UNIT', 'KG', 'BOX', 'BUNDLE', 'PACK']),
  price: z.coerce.number().min(0).max(1e9),
  category: z.string().trim().max(80).nullish(),
});

const productCreateSchema = productFields.extend({
  price: productFields.shape.price.default(0),
  provider_id: z.string().nullish(),
});

const productUpdateSchema = productFields.partial().extend({
  providerId: z.string().nullish(),
  isActive: z.boolean().optional(),
});

module.exports = { productCreateSchema, productUpdateSchema };
