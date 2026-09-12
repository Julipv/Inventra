// src/modules/customers/customers.repository.js
// Acceso a datos de clientes (terceros) de la empresa local.

const prisma = require('../../core/database/prisma');

const createCustomer = ({ companyId, name, idNumber, email, phone }) =>
  prisma.customer.create({
    data: {
      companyId,
      name: name.trim(),
      idNumber: idNumber || null,
      email: email || null,
      phone: phone || null,
    },
  });

const listCustomers = (companyId) =>
  prisma.customer.findMany({
    where: { companyId },
    orderBy: { name: 'asc' },
  });

const findCustomerById = (companyId, id) =>
  prisma.customer.findFirst({ where: { id, companyId } });

const updateCustomer = (companyId, id, data) =>
  prisma.customer.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.idNumber !== undefined ? { idNumber: data.idNumber || null } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
    },
  });

const deleteCustomer = (companyId, id) =>
  prisma.customer.delete({ where: { id } });

module.exports = {
  createCustomer,
  listCustomers,
  findCustomerById,
  updateCustomer,
  deleteCustomer,
};
