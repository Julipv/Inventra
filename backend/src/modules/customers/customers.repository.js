// src/modules/customers/customers.repository.js

const prisma = require('../../core/database/prisma');

const createCustomer = (companyId, { name, idNumber, phone, email }) =>
  prisma.customer.create({ data: { companyId, name, idNumber, phone, email } });

const listCustomers = (companyId) =>
  prisma.customer.findMany({ where: { companyId }, orderBy: { name: 'asc' } });

const findCustomerById = (companyId, id) =>
  prisma.customer.findFirst({ where: { id, companyId } });

const updateCustomer = (companyId, id, data) =>
  prisma.customer.updateMany({ where: { id, companyId }, data });

const deleteCustomer = (companyId, id) =>
  prisma.customer.deleteMany({ where: { id, companyId } });

module.exports = {
  createCustomer,
  listCustomers,
  findCustomerById,
  updateCustomer,
  deleteCustomer,
};
