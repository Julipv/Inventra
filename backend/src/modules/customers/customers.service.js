// src/modules/customers/customers.service.js

const customersRepository = require('./customers.repository');
const AppError = require('../../core/errors/AppError');

const createCustomer = (companyId, data) => {
  if (!data || !data.name || data.name.trim().length < 2) {
    throw new AppError('El nombre del cliente es obligatorio', 400);
  }
  return customersRepository.createCustomer({ companyId, ...data });
};

const listCustomers = (companyId) => {
  if (!companyId) throw new AppError('companyId requerido', 400);
  return customersRepository.listCustomers(companyId);
};

const updateCustomer = async (companyId, id, data) => {
  const exists = await customersRepository.findCustomerById(companyId, id);
  if (!exists) throw new AppError('Cliente no encontrado', 404);
  return customersRepository.updateCustomer(companyId, id, data);
};

const deleteCustomer = async (companyId, id) => {
  const exists = await customersRepository.findCustomerById(companyId, id);
  if (!exists) throw new AppError('Cliente no encontrado', 404);
  return customersRepository.deleteCustomer(companyId, id);
};

module.exports = { createCustomer, listCustomers, updateCustomer, deleteCustomer };
