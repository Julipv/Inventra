// src/modules/sales/sales.service.js
// Reglas de negocio del módulo POS y ventas idempotentes.

const salesRepository = require('./sales.repository');
const AppError = require('../../core/errors/AppError');
const { validateSalePayload } = require('./sales.validators');
const { ROLES } = require('../../shared/constants/roles.constants');
const networkService = require('../network/network.service');

const createSale = async (data, userId, { skipSyncGate = false } = {}) => {
  validateSalePayload(data);

  if (!userId) {
    throw new AppError('El usuario que registra la venta es obligatorio', 400);
  }

  // El guard de sincronización pendiente y el encolado de eventos solo aplican a ventas
  // originadas en el propio Master (POS local). Cuando la venta llega desde el pipeline de
  // ingestión de sincronización (submitSyncOperations), es precisamente el proceso que
  // resuelve ese backlog: aplicar el guard ahí bloquearía la segunda operación de cada lote
  // (la primera venta ya habría encolado una entrada PENDING) y rompería el reintento
  // idempotente.
  if (!skipSyncGate) {
    const pendingNodes = await networkService.listPendingSyncQueue(data.companyId);
    const hasOfflineNode = pendingNodes.some((entry) => entry.status === 'PENDING');

    if (hasOfflineNode) {
      throw new AppError('La sincronización está pendiente para esta empresa. No se permiten ventas mientras existan nodos secundarios sin sincronizar.', 409, 'SYNC_PENDING');
    }
  }

  const sale = await salesRepository.createSale({
    companyId: data.companyId,
    userId,
    customerId: data.customer_id || null,
    idempotencyKey: data.idempotency_key || null,
    paymentMethod: data.payment_method || 'CASH',
    notes: data.notes || null,
    subtotal: data.subtotal || null,
    total: data.total || null,
    paidAmount: data.paid_amount || null,
    changeAmount: data.change_amount || null,
    items: data.items,
  });

  if (!skipSyncGate) {
    await networkService.queueSyncEvent({
      companyId: data.companyId,
      eventType: 'CREATE',
      entityType: 'SALE',
      entityId: sale.id,
      payload: {
        saleId: sale.id,
        companyId: data.companyId,
        total: sale.total,
        createdAt: sale.createdAt,
      },
    });
  }

  return sale;
};

const getSales = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para listar ventas', 400);
  }

  return salesRepository.getSales(companyId);
};

const getSaleById = async (companyId, saleId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para consultar la venta', 400);
  }

  if (!saleId) {
    throw new AppError('El identificador de la venta es obligatorio', 400);
  }

  return salesRepository.getSaleById(companyId, saleId);
};

module.exports = {
  createSale,
  getSales,
  getSaleById,
  SALE_CREATE_ROLES: Object.freeze([ROLES.ADMIN, ROLES.SUPERVISOR, ROLES.CASHIER, ROLES.BILLETERA]),
};
