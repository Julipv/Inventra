// src/modules/products/products.validators.js
// Validaciones de entrada para mantener datos de productos coherentes con Prisma.

const AppError = require('../../core/errors/AppError');

// Debe coincidir con el enum ProductUnit definido en prisma/schema.prisma.
const allowedUnits = [
  'UNIT',
  'KG',
  'BOX',
  'BUNDLE',
  'PACK',
];

const validateProduct = (data) => {
  const {
    name,
    code,
    unit,
    price,
  } = data;

  if (!name || name.trim().length < 2 || name.trim().length > 120) {
    throw new AppError('El nombre del producto debe contener entre 2 y 120 caracteres', 400);
  }

  if (!code || code.trim().length < 2 || code.trim().length > 40) {
    throw new AppError('El código del producto debe contener entre 2 y 40 caracteres', 400);
  }

  if (!unit) {
    throw new AppError('La unidad de medida (unit) es obligatoria', 400);
  }

  if (!allowedUnits.includes(unit)) {
    throw new AppError('La unidad de medida proporcionada no es válida', 400);
  }

  if (price !== undefined && price !== null && Number(price) < 0) {
    throw new AppError('El precio del producto no puede ser inferior a 0', 400);
  }

  if (price !== undefined && price !== null && Number.isNaN(Number(price))) {
    throw new AppError('El precio del producto debe ser un valor numerico', 400);
  }

  if (price !== undefined && price !== null && Number(price) > 1000000000) {
    throw new AppError('El precio del producto excede el límite permitido', 400);
  }
};

module.exports = {
  validateProduct,
};
