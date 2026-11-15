const prisma = require('../../core/database/prisma');
const { runSerializable } = require('../../core/database/serializable');
const AppError = require('../../core/errors/AppError');
const { applyStockChange, approvalsRequired } = require('../inventory/inventory.repository');
const { ROLES } = require('../../shared/constants/roles.constants');

const createCount = ({ companyId, createdById, createdByRole, notes, items }) =>
  runSerializable(async (tx) => {
    const productIds = items.map((item) => item.productId);
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, companyId },
      select: { id: true },
    });
    if (products.length !== productIds.length) {
      throw new AppError('Uno de los productos no pertenece a la empresa', 400, 'INVALID_PRODUCT');
    }

    const stocks = await tx.inventoryStock.findMany({
      where: { companyId, productId: { in: productIds } },
    });
    const systemQuantities = new Map(stocks.map((stock) => [stock.productId, Number(stock.quantity)]));

    const count = await tx.physicalCount.create({
      data: {
        companyId,
        createdById,
        notes: notes || null,
        items: {
          create: items.map(({ productId, physicalQuantity }) => {
            const systemQuantity = systemQuantities.get(productId) ?? 0;
            return { productId, systemQuantity, physicalQuantity, difference: physicalQuantity - systemQuantity };
          }),
        },
      },
    });

    // ADMIN o empresa sin aprobaciones: el conteo se aplica al crearlo.
    if (createdByRole === ROLES.ADMIN || !(await approvalsRequired(tx, companyId))) {
      return applyCount(tx, { companyId, countId: count.id, reviewedById: createdById });
    }
    return getCountById(tx, companyId, count.id);
  });

const getCountById = (client, companyId, id) =>
  client.physicalCount.findFirst({
    where: { id, companyId },
    include: {
      items: {
        include: {
          product: { select: { id: true, name: true, code: true, unit: true } },
        },
      },
      createdBy: { select: { id: true, name: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

const listCounts = (companyId) =>
  prisma.physicalCount.findMany({
    where: { companyId },
    include: {
      createdBy: { select: { id: true, name: true } },
      reviewedBy: { select: { id: true, name: true } },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

const findPendingCount = async (tx, companyId, countId) => {
  const count = await tx.physicalCount.findFirst({ where: { id: countId, companyId } });
  if (!count) throw new AppError('Conteo no encontrado', 404);
  if (count.status !== 'PENDING') throw new AppError('El conteo ya fue revisado', 400, 'ALREADY_REVIEWED');
  return count;
};

const approveCount = ({ companyId, countId, reviewedById }) =>
  runSerializable(async (tx) => {
    await findPendingCount(tx, companyId, countId);
    return applyCount(tx, { companyId, countId, reviewedById });
  });

async function applyCount(tx, { companyId, countId, reviewedById }) {
  const items = await tx.physicalCountItem.findMany({ where: { physicalCountId: countId } });

  for (const { productId, difference } of items) {
    const diff = Number(difference);
    if (diff === 0) continue;

    const type = diff > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT';
    const quantity = Math.abs(diff);
    await applyStockChange(tx, { companyId, productId, type, quantity }, () =>
      new AppError('El stock cambio desde el conteo; realiza un conteo nuevo', 409, 'COUNT_STALE'));

    await tx.inventoryMovement.create({
      data: {
        companyId,
        productId,
        createdById: reviewedById,
        type,
        quantity,
        status: 'APPROVED',
        notes: `Ajuste por conteo físico ${countId}`,
      },
    });
  }

  return tx.physicalCount.update({
    where: { id: countId },
    data: { status: 'APPROVED', reviewedById, reviewedAt: new Date() },
    include: {
      items: { include: { product: { select: { name: true, code: true, unit: true } } } },
      createdBy: { select: { id: true, name: true } },
    },
  });
}

const rejectCount = ({ companyId, countId, reviewedById, reason }) =>
  runSerializable(async (tx) => {
    const count = await findPendingCount(tx, companyId, countId);
    const rejection = reason ? `Rechazo: ${reason}` : 'Rechazado por supervisor';

    return tx.physicalCount.update({
      where: { id: countId },
      data: {
        status: 'REJECTED',
        reviewedById,
        reviewedAt: new Date(),
        notes: count.notes ? `${count.notes} — ${rejection}` : rejection,
      },
    });
  });

module.exports = {
  createCount,
  getCountById,
  listCounts,
  approveCount,
  rejectCount,
};
