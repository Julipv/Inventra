const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const salesRepository = require('./sales.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { runSerializable } = require('../../core/database/serializable');
const { saleSchema, listQuerySchema, mergeItems } = require('./sales.validators');
const networkService = require('../network/network.service');

const isDuplicateKey = (error) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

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

  const existing = await salesRepository.findByIdempotencyKey(companyId, sale.idempotency_key);
  if (existing) return existing;

  try {
    const created = await runSerializable((tx) => salesRepository.createSale(tx, sale));
    if (!nodeId) {
      await networkService.queueSyncEvent({
        companyId,
        eventType: 'CREATE',
        entityType: 'SALE',
        entityId: created.id,
        payload: { saleId: created.id, companyId, total: created.total, createdAt: created.createdAt },
      });
    }
    return created;
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    return salesRepository.findByIdempotencyKey(companyId, sale.idempotency_key);
  }
};

const getSales = (companyId, query) =>
  salesRepository.getSales(companyId, validate(listQuerySchema, query));

const getSaleById = async (companyId, saleId) => {
  const sale = await salesRepository.getSaleById(companyId, saleId);
  if (!sale) throw new AppError('Venta no encontrada', 404);
  return sale;
};

module.exports = { createSale, getSales, getSaleById };
