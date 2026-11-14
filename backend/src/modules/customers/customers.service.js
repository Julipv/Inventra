// src/modules/customers/customers.service.js

const repository = require('./customers.repository');
const validate = require('../../core/validation/validate');
const AppError = require('../../core/errors/AppError');
const { customerCreateSchema, customerUpdateSchema } = require('./customers.validators');

const notFound = () => new AppError('Cliente no encontrado', 404);

const createCustomer = (companyId, body) =>
  repository.createCustomer(companyId, validate(customerCreateSchema, body));

const listCustomers = (companyId) => repository.listCustomers(companyId);

const updateCustomer = async (companyId, id, body) => {
  const { count } = await repository.updateCustomer(companyId, id, validate(customerUpdateSchema, body));
  if (count === 0) throw notFound();
  return repository.findCustomerById(companyId, id);
};

const deleteCustomer = async (companyId, id) => {
  const { count } = await repository.deleteCustomer(companyId, id);
  if (count === 0) throw notFound();
};

module.exports = { createCustomer, listCustomers, updateCustomer, deleteCustomer };
