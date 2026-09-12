// src/modules/providers/providers.repository.js

const prisma = require('../../core/database/prisma');

const createProvider = ({ companyId, name, nit, phone, email }) =>
  prisma.provider.create({
    data: {
      companyId,
      name: name.trim(),
      nit: nit || null,
      phone: phone || null,
      email: email || null,
    },
  });

const listProviders = (companyId) =>
  prisma.provider.findMany({ where: { companyId }, orderBy: { name: 'asc' } });

const findProviderById = (companyId, id) =>
  prisma.provider.findFirst({ where: { id, companyId } });

const updateProvider = (companyId, id, data) =>
  prisma.provider.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.nit !== undefined ? { nit: data.nit || null } : {}),
      ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
    },
  });

const deleteProvider = (companyId, id) => prisma.provider.delete({ where: { id } });

module.exports = { createProvider, listProviders, findProviderById, updateProvider, deleteProvider };
