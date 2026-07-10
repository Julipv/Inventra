// Pruebas de integración del flujo de sincronización Master/Secundaria:
// registro de nodo + token, envío de operaciones (éxito, reintento idempotente,
// conflicto), rechazo de autenticación y heartbeat autenticado por nodo.
//
// Requiere una base de datos Postgres real accesible vía DATABASE_URL (la misma que usa
// `npm run dev`), con las migraciones aplicadas.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const app = require('../../src/app');
const prisma = require('../../src/core/database/prisma');
const { signAccessToken } = require('../../src/core/security/tokens');
const { ROLES } = require('../../src/shared/constants/roles.constants');

let server;
let baseUrl;
const createdCompanyIds = [];

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  for (const companyId of createdCompanyIds) {
    await cleanupCompany(companyId);
  }
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

const cleanupCompany = async (companyId) => {
  await prisma.saleItem.deleteMany({ where: { sale: { companyId } } });
  await prisma.inventoryMovement.deleteMany({ where: { companyId } });
  await prisma.sale.deleteMany({ where: { companyId } });
  await prisma.inventoryStock.deleteMany({ where: { companyId } });
  await prisma.syncQueueEntry.deleteMany({ where: { companyId } });
  await prisma.node.deleteMany({ where: { companyId } });
  await prisma.product.deleteMany({ where: { companyId } });
  await prisma.user.deleteMany({ where: { companyId } });
  await prisma.company.delete({ where: { id: companyId } });
};

const setupCompany = async ({ stockQuantity = 100 } = {}) => {
  const suffix = randomUUID().slice(0, 8);
  const company = await prisma.company.create({ data: { name: `Test Co ${suffix}` } });
  createdCompanyIds.push(company.id);

  const admin = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Admin Test',
      email: `admin-${suffix}@example.com`,
      passwordHash: 'not-used-in-tests',
      role: ROLES.ADMIN,
    },
  });

  const cashier = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Cashier Test',
      email: `cashier-${suffix}@example.com`,
      passwordHash: 'not-used-in-tests',
      role: ROLES.CASHIER,
    },
  });

  const product = await prisma.product.create({
    data: {
      companyId: company.id,
      name: `Producto ${suffix}`,
      code: `SKU-${suffix}`,
      unit: 'UNIT',
      price: 10,
    },
  });

  await prisma.inventoryStock.create({
    data: { companyId: company.id, productId: product.id, quantity: stockQuantity },
  });

  const adminToken = signAccessToken(admin);

  return { company, admin, cashier, product, adminToken };
};

const registerNode = async (adminToken) => {
  const res = await fetch(`${baseUrl}/network/nodes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ name: 'Caja Test', role: 'SECONDARY' }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  return { nodeId: body.data.id, nodeToken: body.data.token };
};

const submitSync = async (nodeToken, operations) => {
  const res = await fetch(`${baseUrl}/network/sync/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Node-Token': nodeToken },
    body: JSON.stringify({ operations }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

test('sync/submit applies a valid offline sale and decrements stock', async () => {
  const { company, cashier, product, adminToken } = await setupCompany({ stockQuantity: 50 });
  const { nodeToken } = await registerNode(adminToken);

  const idempotencyKey = `op-${randomUUID()}`;
  const { status, body } = await submitSync(nodeToken, [
    {
      idempotencyKey,
      type: 'SALE',
      user: cashier.id,
      data: { items: [{ productId: product.id, quantity: 3, unitPrice: 10 }] },
    },
  ]);

  assert.equal(status, 200);
  assert.equal(body.data.ok, 1);
  assert.equal(body.data.results[0].status, 'OK');

  const stock = await prisma.inventoryStock.findUnique({
    where: { companyId_productId: { companyId: company.id, productId: product.id } },
  });
  assert.equal(Number(stock.quantity), 47);
});

test('sync/submit is idempotent on retry (same idempotencyKey does not duplicate the sale)', async () => {
  const { cashier, product, adminToken } = await setupCompany({ stockQuantity: 50 });
  const { nodeToken } = await registerNode(adminToken);

  const idempotencyKey = `op-${randomUUID()}`;
  const op = {
    idempotencyKey,
    type: 'SALE',
    user: cashier.id,
    data: { items: [{ productId: product.id, quantity: 1, unitPrice: 10 }] },
  };

  const first = await submitSync(nodeToken, [op]);
  const second = await submitSync(nodeToken, [op]);

  assert.equal(first.body.data.results[0].status, 'OK');
  assert.equal(second.body.data.results[0].status, 'OK');

  const sales = await prisma.sale.findMany({ where: { idempotencyKey } });
  assert.equal(sales.length, 1);
});

test('sync/submit reports a CONFLICT with INSUFFICIENT_STOCK when stock ran out', async () => {
  const { cashier, product, adminToken } = await setupCompany({ stockQuantity: 2 });
  const { nodeToken } = await registerNode(adminToken);

  const { body } = await submitSync(nodeToken, [
    {
      idempotencyKey: `op-${randomUUID()}`,
      type: 'SALE',
      user: cashier.id,
      data: { items: [{ productId: product.id, quantity: 10, unitPrice: 10 }] },
    },
  ]);

  assert.equal(body.data.results[0].status, 'CONFLICT');
  assert.equal(body.data.results[0].code, 'INSUFFICIENT_STOCK');
});

test('sync/submit reports a CONFLICT with INVALID_USER for a user outside the node company', async () => {
  const { product, adminToken } = await setupCompany({ stockQuantity: 50 });
  const { nodeToken } = await registerNode(adminToken);
  const other = await setupCompany();

  const { body } = await submitSync(nodeToken, [
    {
      idempotencyKey: `op-${randomUUID()}`,
      type: 'SALE',
      user: other.cashier.id,
      data: { items: [{ productId: product.id, quantity: 1, unitPrice: 10 }] },
    },
  ]);

  assert.equal(body.data.results[0].status, 'CONFLICT');
  assert.equal(body.data.results[0].code, 'INVALID_USER');
});

test('sync/submit rejects requests without a valid node token or session', async () => {
  const noAuth = await fetch(`${baseUrl}/network/sync/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operations: [] }),
  });
  assert.equal(noAuth.status, 401);

  const badToken = await fetch(`${baseUrl}/network/sync/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Node-Token': 'nsk_bogus' },
    body: JSON.stringify({ operations: [] }),
  });
  assert.equal(badToken.status, 401);
});

test('heartbeat accepts node-token auth without a user session', async () => {
  const { adminToken } = await setupCompany();
  const { nodeId, nodeToken } = await registerNode(adminToken);

  const res = await fetch(`${baseUrl}/network/nodes/${nodeId}/heartbeat`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Node-Token': nodeToken },
    body: JSON.stringify({ status: 'ONLINE' }),
  });

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.status, 'ONLINE');
});
