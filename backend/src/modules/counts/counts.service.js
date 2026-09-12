// src/modules/counts/counts.service.js

const prisma = require('../../core/database/prisma');
const repository = require('./counts.repository');
const AppError = require('../../core/errors/AppError');

const createCount = async (companyId, createdById, data) => {
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw new AppError('Debe incluir al menos un producto en el conteo', 400);
  }
  if (data.items.length > 1000) {
    throw new AppError('El conteo no puede incluir mas de 1000 items', 400);
  }

  for (const [i, item] of data.items.entries()) {
    if (!item.productId) throw new AppError(`Item ${i + 1}: producto requerido`, 400);
    const sysQ = Number(item.systemQuantity);
    const physQ = Number(item.physicalQuantity);
    if (!Number.isFinite(sysQ) || sysQ < 0) throw new AppError(`Item ${i + 1}: cantidad del sistema invalida`, 400);
    if (!Number.isFinite(physQ) || physQ < 0) throw new AppError(`Item ${i + 1}: cantidad fisica invalida`, 400);
  }

  const productIds = data.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, companyId },
    select: { id: true },
  });
  const valid = new Set(products.map((p) => p.id));
  for (const id of productIds) {
    if (!valid.has(id)) {
      throw new AppError(`Uno de los productos no pertenece a la empresa`, 400);
    }
  }

  return repository.createCount({
    companyId,
    createdById,
    notes: data.notes,
    items: data.items,
  });
};

const listCounts = (companyId) => {
  if (!companyId) throw new AppError('companyId requerido', 400);
  return repository.listCounts(companyId);
};

const getCount = async (companyId, id) => {
  const c = await repository.getCountById(prisma, companyId, id);
  if (!c) throw new AppError('Conteo no encontrado', 404);
  return c;
};

const approveCount = async (companyId, countId, reviewedById) => {
  try {
    return await repository.approveCount({ companyId, countId, reviewedById });
  } catch (err) {
    if (err.message === 'Conteos.CountNotFound') throw new AppError('Conteo no encontrado', 404);
    if (err.message === 'Conteos.AlreadyReviewed') throw new AppError('El conteo ya fue revisado', 400);
    throw err;
  }
};

const rejectCount = async (companyId, countId, reviewedById, reason) => {
  const exists = await prisma.physicalCount.findFirst({ where: { id: countId, companyId } });
  if (!exists) throw new AppError('Conteo no encontrado', 404);
  if (exists.status !== 'PENDING') throw new AppError('Solo se pueden rechazar conteos pendientes', 400);
  return repository.rejectCount({ companyId, countId, reviewedById, reason });
};

module.exports = { createCount, listCounts, getCount, approveCount, rejectCount };
