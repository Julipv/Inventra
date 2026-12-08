const inventoryRepository = require('./inventory.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { movementSchema, lastCostSchema } = require('./inventory.validators');
const { MOVEMENT_CREATE_ROLES } = require('../../shared/constants/roles.constants');

const createMovement = async (data) => {
  const { product_id, type, quantity, unit_price, provider_id, update_cost, notes } = validate(movementSchema, data);

  if (type === 'SALE') {
    throw new AppError('Las ventas se registran desde el POS', 400, 'SALE_VIA_POS');
  }

  return inventoryRepository.createMovement({
    company_id: data.company_id,
    product_id,
    created_by: data.created_by,
    type,
    quantity,
    unit_price,
    // Proveedor y costo solo tienen sentido cuando llega mercancía comprada.
    provider_id: type === 'PURCHASE' ? provider_id : undefined,
    update_cost: type === 'PURCHASE' && unit_price != null && Boolean(update_cost),
    allowed_roles: MOVEMENT_CREATE_ROLES[type],
    notes,
  });
};

// Último precio que cobró ese proveedor por el producto; sin proveedor o sin historial, el costo del producto.
const getLastCost = (companyId, query) => {
  const { product_id, provider_id } = validate(lastCostSchema, query);
  return inventoryRepository.getLastCost({ companyId, productId: product_id, providerId: provider_id });
};

const approveMovement = (movementId, approvedBy) => inventoryRepository.approveMovement({ movementId, approvedBy });

const rejectMovement = (movementId, reviewedBy) => inventoryRepository.rejectMovement({ movementId, reviewedBy });

module.exports = {
  createMovement,
  approveMovement,
  rejectMovement,
  getLastCost,
  getPendingMovements: inventoryRepository.getPendingMovements,
  getStock: inventoryRepository.getStock,
};
