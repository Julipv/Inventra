// src/modules/companies/companies.repository.js
// Acceso a datos de empresas. Cada instalacion local normalmente trabajara con una empresa.

const prisma = require('../../core/database/prisma');

const findCompanyById = async (id) => {
  return prisma.company.findUnique({
    where: { id },
  });
};

const updateCompany = async ({ id, data }) => {
  return prisma.company.update({
    where: { id },
    data,
  });
};

module.exports = {
  findCompanyById,
  updateCompany,
};
