const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const salesRepository = require('./sales.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { runSerializable } = require('../../core/database/serializable');
const { saleSchema, listQuerySchema, mergeItems } = require('./sales.validators');
const cashService = require('../cash/cash.service');
const networkService = require('../network/network.service');

const isDuplicateKey = (error) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

const persistSale = async (sale) => {
  try {
    return await runSerializable(async (tx) => {
      const session = sale.nodeId ? null : await cashService.requireOpenSession(tx, sale);
      return salesRepository.createSale(tx, { ...sale, cashSessionId: session?.id ?? null });
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const existing = await salesRepository.findByIdempotencyKey(sale.companyId, sale.idempotency_key);
    if (!existing) throw error;
    return { sale: existing, created: false };
  }
};

const createSale = async (body, userId, { nodeId = null } = {}) => {
  const { companyId } = body;
  const data = validate(saleSchema, body);
  const sale = {
    ...data,
    companyId,
    userId,
    nodeId,
    idempotency_key: data.idempotency_key ?? crypto.randomUUID(),
    items: mergeItems(data.items),
  };

  const { sale: saved, created } = await persistSale(sale);
  if (created && !nodeId) {
    await networkService.queueSyncEvent({
      companyId,
      eventType: 'CREATE',
      entityType: 'SALE',
      entityId: saved.id,
      payload: { saleId: saved.id, companyId, total: saved.total, createdAt: saved.createdAt },
    });
  }
  return saved;
};

const getSales = (companyId, query) =>
  salesRepository.getSales(companyId, validate(listQuerySchema, query));

const getSaleById = async (companyId, saleId) => {
  const sale = await salesRepository.getSaleById(companyId, saleId);
  if (!sale) throw new AppError('Venta no encontrada', 404);
  return sale;
};

module.exports = { createSale, getSales, getSaleById };
