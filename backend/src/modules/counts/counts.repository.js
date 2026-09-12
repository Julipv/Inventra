// src/modules/counts/counts.repository.js
// Acceso a datos de PhysicalCount y PhysicalCountItem.

const prisma = require('../../core/database/prisma');

const createCount = async ({ companyId, createdById, notes, items }) => {
  return prisma.$transaction(async (tx) => {
    const count = await tx.physicalCount.create({
      data: { companyId, createdById, notes: notes || null },
    });

    for (const item of items) {
      await tx.physicalCountItem.create({
        data: {
          physicalCountId: count.id,
          productId: item.productId,
          systemQuantity: item.systemQuantity,
          physicalQuantity: item.physicalQuantity,
          difference: Number(item.physicalQuantity) - Number(item.systemQuantity),
        },
      });
    }

    return getCountById(tx, companyId, count.id);
  });
};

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

const approveCount = async ({ companyId, countId, reviewedById }) =>
  prisma.$transaction(async (tx) => {
    const count = await tx.physicalCount.findFirst({ where: { id: countId, companyId } });
    if (!count) throw new Error('Conteos.CountNotFound');
    if (count.status !== 'PENDING') throw new Error('Conteos.AlreadyReviewed');

    const items = await tx.physicalCountItem.findMany({
      where: { physicalCountId: countId },
    });

    for (const it of items) {
      const diff = Number(it.difference);
      if (diff === 0) continue;
      const movement = await tx.inventoryMovement.create({
        data: {
          companyId,
          productId: it.productId,
          createdById: reviewedById,
          type: 'ADJUSTMENT',
          quantity: Math.abs(diff),
          status: 'APPROVED',
          notes: `Ajuste por conteo fisico ${countId}`,
        },
      });
      const current = await tx.inventoryStock.findUnique({
        where: { companyId_productId: { companyId, productId: it.productId } },
      });
      const currentQty = current ? Number(current.quantity) : 0;
      const newQty = diff > 0 ? currentQty + Math.abs(diff) : Math.max(0, currentQty - Math.abs(diff));
      await tx.inventoryStock.upsert({
        where: { companyId_productId: { companyId, productId: it.productId } },
        update: { quantity: newQty, updatedAt: new Date() },
        create: { companyId, productId: it.productId, quantity: newQty },
      });
    }

    return tx.physicalCount.update({
      where: { id: countId },
      data: {
        status: 'APPROVED',
        reviewedById,
        reviewedAt: new Date(),
      },
      include: {
        items: { include: { product: { select: { name: true, code: true, unit: true } } } },
        createdBy: { select: { id: true, name: true } },
      },
    });
  });

const rejectCount = ({ companyId, countId, reviewedById, reason }) =>
  prisma.physicalCount.update({
    where: { id: countId },
    data: {
      status: 'REJECTED',
      reviewedById,
      reviewedAt: new Date(),
      notes: reason || 'Rechazado por supervisor',
    },
  });

module.exports = {
  createCount,
  getCountById,
  listCounts,
  approveCount,
  rejectCount,
};
