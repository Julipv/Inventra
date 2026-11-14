// src/modules/providers/providers.validators.js

const { z } = require('zod');
const { nameField, emailField, contactTextField } = require('../../core/validation/fields');

const providerCreateSchema = z.object({
  name: nameField,
  nit: contactTextField,
  phone: contactTextField,
  email: emailField.nullish(),
});

const providerUpdateSchema = providerCreateSchema.partial();

module.exports = { providerCreateSchema, providerUpdateSchema };
