// src/modules/companies/companies.repository.js
// Acceso a datos de empresas. Cada instalacion local normalmente trabajara con una empresa.

const prisma = require('../../core/database/prisma');

const createCompany = async ({ name }) => {
  // Crea la empresa base que luego se relaciona con usuarios, productos e inventario.
  return prisma.company.create({
    data: {
      name,
    },
  });
};

const getAllCompanies = async () => {
  // Lista empresas disponibles en la instalacion local.
  return prisma.company.findMany({
    orderBy: {
      createdAt: 'desc',
    },
  });
};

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
  createCompany,
  getAllCompanies,
  findCompanyById,
  updateCompany,
};
