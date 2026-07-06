// src/modules/sales/sales.service.js
// Reglas de negocio del módulo POS y ventas idempotentes.

const salesRepository = require('./sales.repository');
const AppError = require('../../core/errors/AppError');
const { validateSalePayload } = require('./sales.validators');
const { ROLES } = require('../../shared/constants/roles.constants');

const createSale = async (data, userId) => {
  validateSalePayload(data);

  if (!userId) {
    throw new AppError('El usuario que registra la venta es obligatorio', 400);
  }

  return salesRepository.createSale({
    companyId: data.company_id,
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
