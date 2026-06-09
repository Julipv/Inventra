const inventoryRepository = require('./inventory.repository');

const {
  validateMovement,
} = require('./inventory.validators');

const createMovement = async (data) => {
  const {
    company_id,
    product_id,
    created_by,
    type,
    quantity,
    unit_price,
    notes,
  } = data;

  if (!company_id || !product_id || !type || !quantity) {
    throw new Error('Campos obligatorios faltantes');
  }

    validateMovement(data);

    
  return await inventoryRepository.createMovement({
    company_id,
    product_id,
    created_by,
    type,
    quantity,
    unit_price,
    notes,
  });
};

const getStock = async () => {
  return await inventoryRepository.getStock();
};

module.exports = {
  createMovement,
  getStock,
};