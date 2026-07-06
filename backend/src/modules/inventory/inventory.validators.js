// src/modules/inventory/inventory.validators.js
// Validaciones de entrada para movimientos de inventario.

const AppError = require('../../core/errors/AppError');

// Debe coincidir con el enum InventoryMovementType definido en prisma/schema.prisma.
const allowedMovementTypes = [
  'PURCHASE',
  'SALE',
  'LOSS',
  'DAMAGE',
  'RETURN',
  'ADJUSTMENT',
];

const validateMovement = (data) => {
  const {
    company_id,
    product_id,
    created_by,
    type,
    quantity,
    unit_price,
  } = data;

  if (!company_id) {
    throw new AppError('El campo company_id es obligatorio', 400);
  }

  if (!product_id) {
    throw new AppError('El campo product_id es obligatorio', 400);
  }

  if (!created_by) {
    throw new AppError('El campo created_by es obligatorio', 400);
  }

  if (!type) {
    throw new AppError('El tipo de movimiento es obligatorio', 400);
  }

  if (!allowedMovementTypes.includes(type)) {
    throw new AppError('Tipo de movimiento inválido o no soportado en el sistema', 400);
  }

  if (quantity === undefined || quantity === null) {
    throw new AppError('La cantidad (quantity) es obligatoria', 400);
  }

  if (Number.isNaN(Number(quantity))) {
    throw new AppError('La cantidad debe ser un valor numérico', 400);
  }

  if (Number(quantity) <= 0) {
    throw new AppError('La cantidad debe ser un valor estrictamente mayor a 0', 400);
  }

  if (Number(quantity) > 100000) {
    throw new AppError('La cantidad supera el límite de seguridad permitido por operación', 400);
  }

  if (unit_price !== undefined && unit_price !== null && Number(unit_price) < 0) {
    throw new AppError('El precio unitario no puede ser un valor negativo', 400);
  }

  if (unit_price !== undefined && unit_price !== null && Number.isNaN(Number(unit_price))) {
    throw new AppError('El precio unitario debe ser un valor numerico', 400);
  }
};

module.exports = {
  validateMovement,
};
