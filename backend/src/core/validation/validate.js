const { z } = require('zod');
const AppError = require('../errors/AppError');

z.config(z.locales.es());

const validate = (schema, data) => {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const { message, path } = result.error.issues[0];
  const prefix = path.length ? `${path.join('.')}: ` : '';
  throw new AppError(`${prefix}${message}`, 400, 'VALIDATION_ERROR');
};

module.exports = validate;
