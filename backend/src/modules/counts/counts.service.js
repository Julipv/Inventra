const prisma = require('../../core/database/prisma');
const repository = require('./counts.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { countSchema } = require('./counts.validators');

const createCount = async (companyId, user, data) => {
  const { items, notes } = validate(countSchema, data);

  const productIds = items.map((item) => item.productId);
  if (new Set(productIds).size !== productIds.length) {
    throw new AppError('El conteo contiene productos duplicados', 400, 'DUPLICATE_ITEM');
  }

  return repository.createCount({ companyId, createdById: user.id, createdByRole: user.role, notes, items });
};

const listCounts = (companyId) => repository.listCounts(companyId);

const getCount = async (companyId, id) => {
  const c = await repository.getCountById(prisma, companyId, id);
  if (!c) throw new AppError('Conteo no encontrado', 404);
  return c;
};

const approveCount = (companyId, countId, reviewedById) =>
  repository.approveCount({ companyId, countId, reviewedById });

const rejectCount = (companyId, countId, reviewedById, reason) =>
  repository.rejectCount({ companyId, countId, reviewedById, reason });

module.exports = { createCount, listCounts, getCount, approveCount, rejectCount };
