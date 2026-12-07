const { z } = require('zod');
const { nameField, optionalEmailField, contactTextField } = require('../../core/validation/fields');

const customerCreateSchema = z.object({
  name: nameField,
  idNumber: contactTextField,
  phone: contactTextField,
  email: optionalEmailField,
});

const customerUpdateSchema = customerCreateSchema.partial();

const paymentSchema = z.object({
  amount: z.number().positive().max(1e9).transform((value) => Math.round(value * 100) / 100),
  method: z.enum(['CASH', 'CARD', 'TRANSFER', 'OTHER']).default('CASH'),
  notes: z.string().trim().max(300).optional(),
});

module.exports = { customerCreateSchema, customerUpdateSchema, paymentSchema };
