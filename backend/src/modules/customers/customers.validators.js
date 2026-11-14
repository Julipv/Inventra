// src/modules/customers/customers.validators.js

const { z } = require('zod');
const { nameField, emailField, contactTextField } = require('../../core/validation/fields');

const customerCreateSchema = z.object({
  name: nameField,
  idNumber: contactTextField,
  phone: contactTextField,
  email: emailField.nullish(),
});

const customerUpdateSchema = customerCreateSchema.partial();

module.exports = { customerCreateSchema, customerUpdateSchema };
