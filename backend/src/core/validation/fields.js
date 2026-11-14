const { z } = require('zod');

const passwordField = z.string().min(8).max(72);
const emailField = z.string().trim().toLowerCase().pipe(z.email());
const nameField = z.string().trim().min(2).max(120);

const blankToNull = (schema) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), schema);

const contactTextField = blankToNull(z.string().trim().max(60).nullish());
const optionalEmailField = blankToNull(emailField.nullish());

module.exports = { passwordField, emailField, nameField, contactTextField, optionalEmailField, blankToNull };
