const prisma = require('../../core/database/prisma');
const repository = require('./providers.repository');
const validate = require('../../core/validation/validate');
const AppError = require('../../core/errors/AppError');
const { providerCreateSchema, providerUpdateSchema } = require('./providers.validators');

const notFound = () => new AppError('Proveedor no encontrado', 404);

const createProvider = (companyId, body) =>
  repository.createProvider(companyId, validate(providerCreateSchema, body));

const listProviders = (companyId) => repository.listProviders(companyId);

const updateProvider = async (companyId, id, body) => {
  const { count } = await repository.updateProvider(companyId, id, validate(providerUpdateSchema, body));
  if (count === 0) throw notFound();
  return repository.findProviderById(companyId, id);
};

const deleteProvider = async (companyId, id) => {
  if (await prisma.product.count({ where: { companyId, providerId: id } }) > 0) {
    throw new AppError('Este proveedor tiene productos asignados. Quítaselos antes de eliminarlo.', 409, 'IN_USE');
  }
  const { count } = await repository.deleteProvider(companyId, id);
  if (count === 0) throw notFound();
};

module.exports = { createProvider, listProviders, updateProvider, deleteProvider };
