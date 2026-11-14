// src/modules/companies/companies.service.js
// Reglas de negocio para consultar y actualizar empresas locales.

const companiesRepository = require('./companies.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { updateCompanySchema } = require('./companies.validators');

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

const updateCompany = async (companyId, body) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  return companiesRepository.updateCompany({
    id: companyId,
    data: validate(updateCompanySchema, body),
  });
};

module.exports = {
  getCompany,
  updateCompany,
};
