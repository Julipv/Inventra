// src/modules/inventory/inventory.service.js
// Reglas de negocio para movimientos y consulta de existencias.

const inventoryRepository = require('./inventory.repository');
const AppError = require('../../core/errors/AppError');
const {
  MOVEMENT_CREATE_ROLES,
  MOVEMENT_TYPES_REQUIRING_APPROVAL,
} = require('../../shared/constants/roles.constants');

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

  // Centraliza la validacion para responder errores HTTP claros y consistentes.
  validateMovement(data);

  // Compras, ventas y devoluciones se aprueban automaticamente; los casos sensibles pasan a revision.
  const status = MOVEMENT_TYPES_REQUIRING_APPROVAL.includes(type) ? 'PENDING' : 'APPROVED';

  return inventoryRepository.createMovement({
    company_id,
    product_id,
    created_by,
    type,
    quantity,
    unit_price,
    status,
    allowed_roles: MOVEMENT_CREATE_ROLES[type],
    notes,
  });
};

const approveMovement = async (movementId, data) => {
  if (!movementId) {
    throw new AppError('El identificador del movimiento es obligatorio', 400);
  }

  if (!data.approved_by) {
    throw new AppError('El campo approved_by es obligatorio para aprobar movimientos', 400);
  }

  return inventoryRepository.approveMovement({
    movementId,
    approvedBy: data.approved_by,
  });
};

const rejectMovement = async (movementId, data) => {
  if (!movementId) {
    throw new AppError('El identificador del movimiento es obligatorio', 400);
  }

  if (!data.reviewed_by) {
    throw new AppError('El campo reviewed_by es obligatorio para rechazar movimientos', 400);
  }

  return inventoryRepository.rejectMovement({
    movementId,
    reviewedBy: data.reviewed_by,
  });
};

const getStock = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para consultar stock', 400);
  }

  return inventoryRepository.getStock(companyId);
};

const getPendingMovements = async (companyId, reviewerId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para consultar pendientes', 400);
  }

  if (!reviewerId) {
    throw new AppError('El identificador del usuario revisor es requerido para consultar pendientes', 400);
  }

  return inventoryRepository.getPendingMovements(companyId, reviewerId);
};

module.exports = {
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getStock,
};
