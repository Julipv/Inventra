const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const prisma = require('../../core/database/prisma');
const salesRepository = require('./sales.repository');
const returnsRepository = require('./sales.returns.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { runSerializable } = require('../../core/database/serializable');
const { saleSchema, voidSchema, returnSchema, listQuerySchema, mergeItems } = require('./sales.validators');
const cashService = require('../cash/cash.service');
const networkService = require('../network/network.service');

const isDuplicateKey = (error) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

// Las ventas que llegan de una caja secundaria se cobraron allá: no pasan por una caja abierta en la Master.
const resolveCashSessionId = async (tx, sale) =>
  sale.nodeId ? null : (await cashService.requireOpenSession(tx, sale)).id;

// Misma idempotency_key = misma venta: si ya existe (reintento o sincronización), se devuelve la guardada.
const persistSale = async (sale) => {
  try {
    return await runSerializable((tx) => salesRepository.createSale(tx, sale, resolveCashSessionId));
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const existing = await salesRepository.findByIdempotencyKey(sale.companyId, sale.idempotency_key);
    if (!existing) throw error;
    return { sale: existing, created: false };
  }
};

const createSale = async (body, userId, { nodeId = null, offline = false } = {}) => {
  const { companyId } = body;
  const data = validate(saleSchema, body);
  const sale = {
    ...data,
    companyId,
    userId,
    nodeId,
    offline,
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

const findSale = async (tx, companyId, saleId) => {
  const sale = await salesRepository.getSaleById(tx, companyId, saleId);
  if (!sale) throw new AppError('Venta no encontrada', 404);
  return sale;
};

const getSaleById = (companyId, saleId) => findSale(prisma, companyId, saleId);

const voidSale = ({ companyId, id: userId }, saleId, body) => {
  const { reason } = validate(voidSchema, body);
  return runSerializable(async (tx) => {
    await returnsRepository.voidSale(tx, await findSale(tx, companyId, saleId), userId, reason);
    return findSale(tx, companyId, saleId);
  });
};

const createReturn = ({ companyId, id: userId }, saleId, body) => {
  const data = validate(returnSchema, body);
  const resolveRefundSessionId = async (tx, method) => method === 'CASH'
    ? (await cashService.requireOpenSession(tx, { companyId, userId }, 'Abre la caja antes de hacer un reintegro en efectivo')).id
    : (await cashService.findOpenSession(tx, { companyId, userId }))?.id ?? null;
  return runSerializable(async (tx) =>
    returnsRepository.createReturn(tx, await findSale(tx, companyId, saleId), { ...data, userId }, resolveRefundSessionId));
};

module.exports = { createSale, getSales, getSaleById, voidSale, createReturn };
