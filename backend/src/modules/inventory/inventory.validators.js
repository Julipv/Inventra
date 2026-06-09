const allowedMovementTypes = [
  'PURCHASE',
  'SALE',
  'LOSS',
  'DAMAGE',
  'RETURN',
  'TRANSFER',
  'ADJUSTMENT',
  'COUNT',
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
    throw new Error('company_id es obligatorio');
  }

  if (!product_id) {
    throw new Error('product_id es obligatorio');
  }

  if (!created_by) {
    throw new Error('created_by es obligatorio');
  }

  if (!type) {
    throw new Error('type es obligatorio');
  }

  if (!allowedMovementTypes.includes(type)) {
    throw new Error('Tipo de movimiento inválido');
  }

  if (quantity === undefined || quantity === null) {
    throw new Error('quantity es obligatorio');
  }

  if (isNaN(quantity)) {
    throw new Error('quantity debe ser numérico');
  }

  if (Number(quantity) <= 0) {
    throw new Error('quantity debe ser mayor a 0');
  }

  // límite de seguridad
  if (Number(quantity) > 100000) {
    throw new Error('quantity demasiado grande');
  }

  if (unit_price !== undefined && Number(unit_price) < 0) {
    throw new Error('unit_price inválido');
  }
};

module.exports = {
  validateMovement,
};