// Pruebas de integración del flujo de sincronización Master/Secundaria:
// registro de nodo + token, envío de operaciones (éxito, reintento idempotente,
// conflicto), rechazo de autenticación y heartbeat autenticado por nodo.
//
// Requiere una base de datos Postgres real accesible vía DATABASE_URL (la misma que usa
// `npm run dev`), con las migraciones aplicadas.

require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const prisma = require('../../src/core/database/prisma');
const { startServer, createCompany, cleanupCompanies, api } = require('../helpers/fixtures');

let server;
let baseUrl;

before(async () => {
  server = await startServer();
  baseUrl = server.baseUrl;
});

after(async () => {
  await cleanupCompanies();
  await prisma.$disconnect();
  await server.close();
});

const setupCompany = async ({ stockQuantity = 100 } = {}) => {
  const { tokens, ...rest } = await createCompany({ stock: stockQuantity, price: 10 });
  return { ...rest, adminToken: tokens.admin };
};

const registerNode = async (adminToken) => {
  const res = await api(baseUrl, adminToken).post('/network/nodes', { name: 'Caja Test', role: 'SECONDARY' });
  assert.equal(res.status, 201);
  return { nodeId: res.body.data.id, nodeToken: res.body.data.token };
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

test('una venta sin conexión con stock agotado se acepta y queda como diferencia por revisar', async () => {
  const { company, cashier, product, adminToken } = await setupCompany({ stockQuantity: 2 });
  const { nodeToken } = await registerNode(adminToken);

  const { body } = await submitSync(nodeToken, [
    {
      idempotencyKey: `op-${randomUUID()}`,
      type: 'SALE',
      user: cashier.id,
      data: { items: [{ productId: product.id, quantity: 10, unitPrice: 10 }] },
    },
  ]);

  assert.equal(body.data.results[0].status, 'OK');
  const stock = await prisma.inventoryStock.findUnique({
    where: { companyId_productId: { companyId: company.id, productId: product.id } },
  });
  assert.equal(Number(stock.quantity), -8);

  const admin$ = api(baseUrl, adminToken);
  const list = (await admin$.get('/network/discrepancies')).body.data;
  assert.deepEqual(list.map((d) => d.kind), ['NEGATIVE_STOCK']);
  assert.equal(list[0].product.name, product.name);

  assert.equal((await admin$.patch(`/network/discrepancies/${list[0].id}/resolve`)).status, 200);
  assert.equal((await admin$.get('/network/discrepancies')).body.data.length, 0);
});

test('sync/submit reports a CONFLICT for any business rejection such as PAID_INSUFFICIENT', async () => {
  const { cashier, product, adminToken } = await setupCompany({ stockQuantity: 50 });
  const { nodeToken } = await registerNode(adminToken);

  const { body } = await submitSync(nodeToken, [
    {
      idempotencyKey: `op-${randomUUID()}`,
      type: 'SALE',
      user: cashier.id,
      data: { items: [{ productId: product.id, quantity: 2 }], payment_method: 'CASH', paid_amount: 5 },
    },
  ]);

  assert.equal(body.data.results[0].status, 'CONFLICT');
  assert.equal(body.data.results[0].code, 'PAID_INSUFFICIENT');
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

test('nodes/self returns the sanitized node for a valid node token', async () => {
  const { adminToken } = await setupCompany();
  const { nodeId, nodeToken } = await registerNode(adminToken);

  const res = await fetch(`${baseUrl}/network/nodes/self`, { headers: { 'X-Node-Token': nodeToken } });
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.data.id, nodeId);
  assert.equal(body.data.name, 'Caja Test');
  assert.equal('tokenHash' in body.data, false);
});

test('nodes/self rejects missing or invalid node tokens with 401', async () => {
  const noToken = await fetch(`${baseUrl}/network/nodes/self`);
  assert.equal(noToken.status, 401);

  const badToken = await fetch(`${baseUrl}/network/nodes/self`, { headers: { 'X-Node-Token': 'nsk_bogus' } });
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

const heartbeat = (nodeId, nodeToken, body) =>
  fetch(`${baseUrl}/network/nodes/${nodeId}/heartbeat`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Node-Token': nodeToken },
    body: JSON.stringify(body),
  });

test('a paused node is rejected with NODE_PAUSED', async () => {
  const { adminToken } = await setupCompany();
  const { nodeId, nodeToken } = await registerNode(adminToken);
  await prisma.node.update({ where: { id: nodeId }, data: { status: 'PAUSED' } });

  const { status, body } = await submitSync(nodeToken, []);

  assert.equal(status, 403);
  assert.equal(body.code, 'NODE_PAUSED');
});

test('a MASTER node token is rejected with NODE_NOT_SECONDARY', async () => {
  const { adminToken } = await setupCompany();
  const res = await api(baseUrl, adminToken).post('/network/nodes', { name: 'Master', role: 'MASTER' });

  const { status, body } = await submitSync(res.body.data.token, []);

  assert.equal(status, 403);
  assert.equal(body.code, 'NODE_NOT_SECONDARY');
});

test('a node cannot send heartbeats for another node', async () => {
  const { adminToken } = await setupCompany();
  const a = await registerNode(adminToken);
  const b = await registerNode(adminToken);

  const res = await heartbeat(b.nodeId, a.nodeToken, { status: 'ONLINE' });

  assert.equal(res.status, 403);
  assert.equal((await res.json()).code, 'NODE_MISMATCH');
});

test('a node cannot pause itself through heartbeat', async () => {
  const { adminToken } = await setupCompany();
  const { nodeId, nodeToken } = await registerNode(adminToken);

  const res = await heartbeat(nodeId, nodeToken, { status: 'PAUSED' });

  assert.equal(res.status, 200);
  assert.notEqual((await res.json()).data.status, 'PAUSED');
});

test('heartbeat rejects an invalid status with 400', async () => {
  const { adminToken } = await setupCompany();
  const { nodeId, nodeToken } = await registerNode(adminToken);

  const res = await heartbeat(nodeId, nodeToken, { status: 'HACKED' });

  assert.equal(res.status, 400);
});

test('la venta sin conexión respeta el precio cobrado, su hora real y señala el precio anterior', async () => {
  const { cashier, product, adminToken } = await setupCompany({ stockQuantity: 50 });
  const { nodeId, nodeToken } = await registerNode(adminToken);
  const idempotencyKey = `op-${randomUUID()}`;
  const soldAt = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

  await submitSync(nodeToken, [
    { idempotencyKey, type: 'SALE', user: cashier.id, data: { soldAt, items: [{ productId: product.id, quantity: 2, unitPrice: 1 }] } },
  ]);

  const sale = await prisma.sale.findFirst({ where: { idempotencyKey } });
  assert.equal(sale.nodeId, nodeId);
  assert.equal(Number(sale.total), 2);
  assert.equal(sale.createdAt.toISOString(), soldAt);
  assert.ok(sale.syncedAt);
  const kinds = (await api(baseUrl, adminToken).get('/network/discrepancies')).body.data.map((d) => d.kind);
  assert.deepEqual(kinds, ['OLD_PRICE']);
});

test('sync/submit rejects more than 200 operations with 400', async () => {
  const { adminToken } = await setupCompany();
  const { nodeToken } = await registerNode(adminToken);
  const operations = Array.from({ length: 201 }, () => ({ type: 'SALE' }));

  const { status } = await submitSync(nodeToken, operations);

  assert.equal(status, 400);
});

test('POST /network/sync/queue/process works without a nodeId', async () => {
  const { adminToken } = await setupCompany();

  const res = await api(baseUrl, adminToken).post('/network/sync/queue/process', {});

  assert.equal(res.status, 200);
});

test('POST /network/nodes ignores a companyId sent in the body', async () => {
  const mine = await setupCompany();
  const other = await setupCompany();

  const res = await api(baseUrl, mine.adminToken).post('/network/nodes', {
    name: 'Caja Test',
    role: 'SECONDARY',
    companyId: other.company.id,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.data.companyId, mine.company.id);
});

test('sync/submit rejects a non-object operation with 400', async () => {
  const { adminToken } = await setupCompany();
  const { nodeToken } = await registerNode(adminToken);

  const { status } = await submitSync(nodeToken, [null]);

  assert.equal(status, 400);
});

test('una caja se empareja con el código de 6 dígitos y la Master prueba su identidad', async () => {
  const crypto = require('node:crypto');
  const { adminToken } = await setupCompany();
  const admin$ = api(baseUrl, adminToken);
  const anon$ = api(baseUrl);

  const { code } = (await admin$.post('/network/pairing-codes')).body.data;
  assert.match(code, /^\d{6}$/);

  const wrong = String((Number(code) + 1) % 1e6).padStart(6, '0');
  assert.equal((await anon$.post('/network/pair', { code: wrong, name: 'Caja 2' })).status, 400);

  const paired = await anon$.post('/network/pair', { code, name: 'Caja 2' });
  assert.equal(paired.status, 201);
  const { node, token, masterId } = paired.body.data;
  assert.match(masterId, /^[0-9a-f]{16}$/);
  assert.equal((await anon$.post('/network/pair', { code, name: 'Caja 3' })).status, 400);

  const nonce = crypto.randomBytes(16).toString('hex');
  const { proof } = (await anon$.post('/network/proof', { nodeId: node.id, nonce })).body.data;
  const key = crypto.createHash('sha256').update(token).digest('hex');
  assert.equal(proof, crypto.createHmac('sha256', key).update(nonce).digest('hex'));
  assert.equal((await anon$.post('/network/proof', { nodeId: randomUUID(), nonce })).status, 404);
});
