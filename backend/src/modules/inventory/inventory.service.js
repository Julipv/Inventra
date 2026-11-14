const inventoryRepository = require('./inventory.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { movementSchema } = require('./inventory.validators');
const { MOVEMENT_CREATE_ROLES, MOVEMENT_TYPES_REQUIRING_APPROVAL } = require('../../shared/constants/roles.constants');

const createMovement = async (data) => {
  const { product_id, type, quantity, unit_price, notes } = validate(movementSchema, data);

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
    status: MOVEMENT_TYPES_REQUIRING_APPROVAL.includes(type) ? 'PENDING' : 'APPROVED',
    allowed_roles: MOVEMENT_CREATE_ROLES[type],
    notes,
  });
};

const approveMovement = (movementId, approvedBy) => inventoryRepository.approveMovement({ movementId, approvedBy });

const rejectMovement = (movementId, reviewedBy) => inventoryRepository.rejectMovement({ movementId, reviewedBy });

module.exports = {
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements: inventoryRepository.getPendingMovements,
  getStock: inventoryRepository.getStock,
};
