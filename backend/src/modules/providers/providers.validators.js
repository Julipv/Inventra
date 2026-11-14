// src/modules/providers/providers.validators.js

const { z } = require('zod');
const { nameField, optionalEmailField, contactTextField } = require('../../core/validation/fields');

const providerCreateSchema = z.object({
  name: nameField,
  nit: contactTextField,
  phone: contactTextField,
  email: optionalEmailField,
});

const providerUpdateSchema = providerCreateSchema.partial();

module.exports = { providerCreateSchema, providerUpdateSchema };
