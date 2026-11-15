require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const { startServer, createCompany, cleanupCompanies, api, openCash } = require('../helpers/fixtures');

let server;

before(async () => {
  server = await startServer();
});

after(async () => {
  await cleanupCompanies();
  await prisma.$disconnect();
  await server.close();
});

const stockOf = async (company, product) =>
  Number((await prisma.inventoryStock.findUnique({
    where: { companyId_productId: { companyId: company.id, productId: product.id } },
  })).quantity);

const setup = async (stock = 10) => {
  const ctx = await createCompany({ stock });
  return {
    ...ctx,
    admin$: api(server.baseUrl, ctx.tokens.admin),
    cashier$: api(server.baseUrl, ctx.tokens.cashier),
    worker$: api(server.baseUrl, ctx.tokens.worker),
  };
};

test('approved ADJUSTMENT_IN adds stock', async () => {
  const { admin$, cashier$, company, product } = await setup();
  const created = await cashier$.post('/inventory/movement', { product_id: product.id, type: 'ADJUSTMENT_IN', quantity: 3 });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.status, 'PENDING');
  const approved = await admin$.patch(`/inventory/movement/${created.body.data.id}/approve`);
  assert.equal(approved.status, 200);
  assert.equal(await stockOf(company, product), 13);
});

test('a new product appears in stock at 0 and accepts a PURCHASE', async () => {
  const { admin$, product } = await setup();
  const created = await admin$.post('/products', { name: 'Nuevo', code: 'NEW-STOCK', unit: 'UNIT', price: 10 });
  assert.equal(created.status, 201);
  const id = created.body.data.id;

  const stock = await admin$.get('/inventory/stock');
  assert.equal(Number(stock.body.data.find((row) => row.productId === id).quantity), 0);

  const purchase = await admin$.post('/inventory/movement', { product_id: id, type: 'PURCHASE', quantity: 4 });
  assert.equal(purchase.status, 201);

  assert.equal((await admin$.del(`/products/${product.id}`)).status, 204);
  const after = await admin$.get('/inventory/stock');
  assert.equal(Number(after.body.data.find((row) => row.productId === id).quantity), 4);
  assert.equal(after.body.data.some((row) => row.productId === product.id), false);
});

test('rejecting a count keeps the creator notes', async () => {
  const { admin$, cashier$, product } = await setup();
  const created = await cashier$.post('/counts', { notes: 'Bodega 2', items: [{ productId: product.id, physicalQuantity: 9 }] });
  const rejected = await admin$.patch(`/counts/${created.body.data.id}/reject`, { reason: 'Recontar' });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.data.notes, 'Bodega 2 — Rechazo: Recontar');
});

test('worker can create a LOSS movement as PENDING', async () => {
  const { worker$, product } = await setup();
  const res = await worker$.post('/inventory/movement', { product_id: product.id, type: 'LOSS', quantity: 1 });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.status, 'PENDING');
});

test('manual SALE movement is rejected', async () => {
  const { cashier$, company, product } = await setup();
  const res = await cashier$.post('/inventory/movement', { product_id: product.id, type: 'SALE', quantity: 1 });
  assert.equal(res.status, 400);
  assert.equal(res.body.code ?? res.body.error?.code, 'SALE_VIA_POS');
  assert.equal(await stockOf(company, product), 10);
});

test('legacy ADJUSTMENT type is rejected', async () => {
  const { cashier$, product } = await setup();
  const res = await cashier$.post('/inventory/movement', { product_id: product.id, type: 'ADJUSTMENT', quantity: 1 });
  assert.equal(res.status, 400);
});

test('count baseline is read from the server and approval applies the delta', async () => {
  const { admin$, cashier$, company, product } = await setup(10);
  const created = await cashier$.post('/counts', {
    items: [{ productId: product.id, physicalQuantity: 8, systemQuantity: 999 }],
  });
  assert.equal(created.status, 201);
  assert.equal(Number(created.body.data.items[0].systemQuantity), 10);

  await openCash(cashier$);
  const sale = await cashier$.post('/sales', { items: [{ productId: product.id, quantity: 2 }], paid_amount: 5000 });
  assert.equal(sale.status, 201);

  const approved = await admin$.patch(`/counts/${created.body.data.id}/approve`);
  assert.equal(approved.status, 200);
  assert.equal(await stockOf(company, product), 6);

  const movement = await prisma.inventoryMovement.findFirst({
    where: { companyId: company.id, type: { in: ['ADJUSTMENT_IN', 'ADJUSTMENT_OUT'] } },
  });
  assert.equal(movement.type, 'ADJUSTMENT_OUT');
  assert.equal(Number(movement.quantity), 2);
});

test('approving a stale count returns COUNT_STALE', async () => {
  const { admin$, cashier$, company, product } = await setup(3);
  const created = await cashier$.post('/counts', { items: [{ productId: product.id, physicalQuantity: 0 }] });
  assert.equal(created.status, 201);

  await openCash(cashier$);
  const sale = await cashier$.post('/sales', { items: [{ productId: product.id, quantity: 3 }], paid_amount: 5000 });
  assert.equal(sale.status, 201);

  const res = await admin$.patch(`/counts/${created.body.data.id}/approve`);
  assert.equal(res.status, 409);
  assert.equal(res.body.code ?? res.body.error?.code, 'COUNT_STALE');
  assert.equal(await stockOf(company, product), 0);
});

test('count with a duplicated product is rejected', async () => {
  const { cashier$, product } = await setup();
  const res = await cashier$.post('/counts', {
    items: [{ productId: product.id, physicalQuantity: 1 }, { productId: product.id, physicalQuantity: 2 }],
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.code ?? res.body.error?.code, 'DUPLICATE_ITEM');
});

test('a reviewed count cannot be rejected', async () => {
  const { admin$, cashier$, product } = await setup();
  const created = await cashier$.post('/counts', { items: [{ productId: product.id, physicalQuantity: 10 }] });
  assert.equal((await admin$.patch(`/counts/${created.body.data.id}/approve`)).status, 200);
  assert.equal((await admin$.patch(`/counts/${created.body.data.id}/reject`, {})).status, 400);
});

test('admin outgoing adjustment applies immediately', async () => {
  const { admin$, company, product } = await setup(10);
  const res = await admin$.post('/inventory/movement', { product_id: product.id, type: 'ADJUSTMENT_OUT', quantity: 4 });
  assert.equal(res.body.data.status, 'APPROVED');
  assert.equal(await stockOf(company, product), 6);
});

test('first stock load by a worker applies immediately, later ones wait', async () => {
  const { worker$, company, product } = await setup(0);
  const first = await worker$.post('/inventory/movement', { product_id: product.id, type: 'ADJUSTMENT_IN', quantity: 5 });
  assert.equal(first.body.data.status, 'APPROVED');
  const second = await worker$.post('/inventory/movement', { product_id: product.id, type: 'ADJUSTMENT_IN', quantity: 1 });
  assert.equal(second.body.data.status, 'PENDING');
  assert.equal(await stockOf(company, product), 5);
});

test('with approvals disabled movements and counts apply immediately', async () => {
  const { admin$, cashier$, worker$, company, product } = await setup(10);
  assert.equal((await cashier$.get('/companies/me/policy')).body.data.requireMovementApproval, true);
  const toggled = await admin$.patch('/companies/me', { name: company.name, requireMovementApproval: false });
  assert.equal(toggled.status, 200);
  assert.equal((await cashier$.get('/companies/me/policy')).body.data.requireMovementApproval, false);

  const loss = await worker$.post('/inventory/movement', { product_id: product.id, type: 'LOSS', quantity: 2 });
  assert.equal(loss.body.data.status, 'APPROVED');
  const count = await cashier$.post('/counts', { items: [{ productId: product.id, physicalQuantity: 5 }] });
  assert.equal(count.body.data.status, 'APPROVED');
  assert.equal(await stockOf(company, product), 5);
});

test('pending outgoing movement larger than stock is rejected up front', async () => {
  const { worker$, product } = await setup(10);
  const res = await worker$.post('/inventory/movement', { product_id: product.id, type: 'LOSS', quantity: 50 });
  assert.equal(res.status, 400);
});

test('stock tells whether a product already had applied movements', async () => {
  const { admin$, product } = await setup(10);
  const before = (await admin$.get('/inventory/stock')).body.data.find((row) => row.productId === product.id);
  assert.equal(before.product._count.movements, 0);
  await admin$.post('/inventory/movement', { product_id: product.id, type: 'PURCHASE', quantity: 1 });
  const after = (await admin$.get('/inventory/stock')).body.data.find((row) => row.productId === product.id);
  assert.equal(after.product._count.movements, 1);
});
