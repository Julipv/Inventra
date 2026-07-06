// src/modules/companies/companies.service.js
// Reglas de negocio para crear y consultar empresas locales.

const companiesRepository = require('./companies.repository');
const AppError = require('../../core/errors/AppError');

const createCompany = async ({ name }) => {
  if (!name || name.trim().length < 2) {
    throw new AppError('El nombre de la empresa debe contener al menos 2 caracteres', 400);
  }

  return companiesRepository.createCompany({
    name: name.trim(),
  });
};

const getAllCompanies = async () => {
  return companiesRepository.getAllCompanies();
};

const getCompany = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  const company = await companiesRepository.findCompanyById(companyId);
  if (!company) {
    throw new AppError('La empresa solicitada no existe', 404);
  }

  return company;
};

const updateCompany = async (companyId, { name }) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  if (!name || name.trim().length < 2) {
    throw new AppError('El nombre de la empresa debe contener al menos 2 caracteres', 400);
  }

  return companiesRepository.updateCompany({
    id: companyId,
    data: {
      name: name.trim(),
    },
  });
};

module.exports = {
  createCompany,
  getAllCompanies,
  getCompany,
  updateCompany,
};
