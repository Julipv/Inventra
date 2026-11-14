// src/modules/providers/providers.repository.js

const prisma = require('../../core/database/prisma');

const createProvider = (companyId, { name, nit, phone, email }) =>
  prisma.provider.create({ data: { companyId, name, nit, phone, email } });

const listProviders = (companyId) =>
  prisma.provider.findMany({ where: { companyId }, orderBy: { name: 'asc' } });

const findProviderById = (companyId, id) =>
  prisma.provider.findFirst({ where: { id, companyId } });

const updateProvider = (companyId, id, data) =>
  prisma.provider.updateMany({ where: { id, companyId }, data });

const deleteProvider = (companyId, id) =>
  prisma.provider.deleteMany({ where: { id, companyId } });

module.exports = {
  createProvider,
  listProviders,
  findProviderById,
  updateProvider,
  deleteProvider,
};
