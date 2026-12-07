const prisma = require('../../core/database/prisma');

const findSettings = (companyId) => prisma.mailSettings.findUnique({ where: { companyId } });

const saveSettings = (companyId, data) =>
  prisma.mailSettings.upsert({ where: { companyId }, create: { companyId, ...data }, update: data });

const findCompany = (companyId) => prisma.company.findUnique({ where: { id: companyId }, select: { name: true } });

const findSale = (companyId, saleId) =>
  prisma.sale.findFirst({
    where: { id: saleId, companyId },
    select: { id: true, number: true, numberPrefix: true, customer: { select: { id: true, name: true, email: true } } },
  });

const setCustomerEmail = (customerId, email) => prisma.customer.update({ where: { id: customerId }, data: { email } });

const logEmail = (data) => prisma.emailLog.create({ data });

module.exports = { findSettings, saveSettings, findCompany, findSale, setCustomerEmail, logEmail };
