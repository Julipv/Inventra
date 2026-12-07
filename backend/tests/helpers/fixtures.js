const { randomUUID } = require('node:crypto');

const app = require('../../src/app');
const prisma = require('../../src/core/database/prisma');
const { signAccessToken } = require('../../src/core/security/tokens');
const { ROLES } = require('../../src/shared/constants/roles.constants');

const companyIds = [];

const startServer = async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

const createUser = (companyId, suffix, role) =>
  prisma.user.create({
    data: {
      companyId,
      name: `${role} Test`,
      email: `${role.toLowerCase()}-${suffix}@example.com`,
      username: `${role.toLowerCase()}-${suffix}`,
      passwordHash: 'not-used-in-tests',
      role,
    },
  });

const createCompany = async ({ stock = 100, price = 1000, taxRate = 19 } = {}) => {
  const suffix = randomUUID().slice(0, 8);
  const company = await prisma.company.create({ data: { name: `Test Co ${suffix}` } });
  companyIds.push(company.id);

  const [admin, cashier, worker] = await Promise.all(
    [ROLES.ADMIN, ROLES.CASHIER, ROLES.WORKER].map((role) => createUser(company.id, suffix, role)),
  );
  const product = await prisma.product.create({
    data: { companyId: company.id, name: `Producto ${suffix}`, code: `SKU-${suffix}`, unit: 'UNIT', price, taxRate },
  });
  await prisma.inventoryStock.create({
    data: { companyId: company.id, productId: product.id, quantity: stock },
  });

  return {
    company,
    admin,
    cashier,
    worker,
    product,
    tokens: { admin: signAccessToken(admin), cashier: signAccessToken(cashier), worker: signAccessToken(worker) },
  };
};

const cleanupCompanies = async () => {
  const where = { companyId: { in: companyIds } };
  await prisma.syncDiscrepancy.deleteMany({ where });
  await prisma.emailLog.deleteMany({ where });
  await prisma.mailSettings.deleteMany({ where });
  await prisma.customerPayment.deleteMany({ where });
  await prisma.saleReturnItem.deleteMany({ where: { saleReturn: where } });
  await prisma.saleReturn.deleteMany({ where });
  await prisma.saleItem.deleteMany({ where: { sale: where } });
  await prisma.inventoryMovement.deleteMany({ where });
  await prisma.sale.deleteMany({ where });
  await prisma.cashSession.deleteMany({ where });
  await prisma.physicalCountItem.deleteMany({ where: { physicalCount: where } });
  await prisma.physicalCount.deleteMany({ where });
  await prisma.inventoryStock.deleteMany({ where });
  await prisma.syncQueueEntry.deleteMany({ where });
  await prisma.node.deleteMany({ where });
  await prisma.product.deleteMany({ where });
  await prisma.customer.deleteMany({ where });
  await prisma.provider.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
  companyIds.length = 0;
};

const api = (baseUrl, token) => {
  const request = async (method, path, payload) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  };

  return {
    get: (path) => request('GET', path),
    post: (path, payload) => request('POST', path, payload),
    patch: (path, payload) => request('PATCH', path, payload),
    put: (path, payload) => request('PUT', path, payload),
    del: (path) => request('DELETE', path),
  };
};

const openCash = (http, openingAmount = 0) => http.post('/cash/open', { openingAmount });

module.exports = { startServer, createCompany, cleanupCompanies, api, openCash };
