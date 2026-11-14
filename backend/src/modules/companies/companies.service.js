const companiesRepository = require('./companies.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { updateCompanySchema } = require('./companies.validators');

const getCompany = async (companyId) => {
  const company = await companiesRepository.findCompanyById(companyId);
  if (!company) {
    throw new AppError('La empresa solicitada no existe', 404);
  }

  return company;
};

const updateCompany = async (companyId, body) => {
  return companiesRepository.updateCompany({
    id: companyId,
    data: validate(updateCompanySchema, body),
  });
};

module.exports = {
  getCompany,
  updateCompany,
};
