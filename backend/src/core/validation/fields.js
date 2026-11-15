const { z } = require('zod');

const passwordField = z.string().min(8).max(72);
const emailField = z.string().trim().toLowerCase().pipe(z.email());
const nameField = z.string().trim().min(2).max(120);
// Usuario para iniciar sesión: sin espacios, en minúsculas para que "Caja1" y "caja1" sean el mismo.
const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, 'El usuario debe tener de 3 a 30 letras, números, punto, guion o guion bajo, sin espacios');

const blankToNull = (schema) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), schema);

const contactTextField = blankToNull(z.string().trim().max(60).nullish());
const optionalEmailField = blankToNull(emailField.nullish());

module.exports = { passwordField, emailField, nameField, usernameField, contactTextField, optionalEmailField, blankToNull };
