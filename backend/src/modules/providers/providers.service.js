// src/modules/providers/providers.service.js

const repository = require('./providers.repository');
const AppError = require('../../core/errors/AppError');

const createProvider = (companyId, data) => {
  if (!data || !data.name || data.name.trim().length < 2) {
    throw new AppError('El nombre del proveedor es obligatorio', 400);
  }
  return repository.createProvider({ companyId, ...data });
};

const listProviders = (companyId) => {
  if (!companyId) throw new AppError('companyId requerido', 400);
  return repository.listProviders(companyId);
};

const updateProvider = async (companyId, id, data) => {
  const exists = await repository.findProviderById(companyId, id);
  if (!exists) throw new AppError('Proveedor no encontrado', 404);
  return repository.updateProvider(companyId, id, data);
};

const deleteProvider = async (companyId, id) => {
  const exists = await repository.findProviderById(companyId, id);
  if (!exists) throw new AppError('Proveedor no encontrado', 404);
  return repository.deleteProvider(companyId, id);
};

module.exports = { createProvider, listProviders, updateProvider, deleteProvider };
