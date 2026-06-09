const allowedUnits = [
  'UNIT',
  'KG',
  'BOX',
  'BUNDLE',
  'PACK',
];

const validateProduct = (data) => {

  const {
    company_id,
    name,
    code,
    unit,
    price,
  } = data;

  if (!company_id) {
    throw new Error('company_id es obligatorio');
  }

  if (!name || name.trim().length < 2) {
    throw new Error('Nombre inválido');
  }

  if (!code || code.trim().length < 2) {
    throw new Error('Código inválido');
  }

  if (!unit) {
    throw new Error('unit es obligatorio');
  }

  if (!allowedUnits.includes(unit)) {
    throw new Error('Unidad inválida');
  }

  if (price !== undefined && Number(price) < 0) {
    throw new Error('Precio inválido');
  }
};

module.exports = {
  validateProduct,
};