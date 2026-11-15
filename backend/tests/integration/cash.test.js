require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const salesService = require('../../src/modules/sales/sales.service');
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

const setup = async () => {
  const ctx = await createCompany({ stock: 50, price: 1000, taxRate: 0 });
  return {
    ...ctx,
    cashier$: api(server.baseUrl, ctx.tokens.cashier),
    admin$: api(server.baseUrl, ctx.tokens.admin),
  };
};

const sell = (http, product, quantity, payment_method) =>
  http.post('/sales', { items: [{ productId: product.id, quantity }], payment_method });

test('selling without an open session returns CASH_SESSION_REQUIRED', async () => {
  const { cashier$, product } = await setup();
  const res = await sell(cashier$, product, 1, 'CASH');
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'CASH_SESSION_REQUIRED');
});

test('opening a second session returns CASH_SESSION_OPEN and current returns the open one', async () => {
  const { cashier$ } = await setup();
  assert.equal((await cashier$.get('/cash/current')).body.data, null);
  const opened = await openCash(cashier$, 100);
  assert.equal(opened.status, 201);
  assert.equal((await cashier$.get('/cash/current')).body.data.id, opened.body.data.id);
  const again = await openCash(cashier$);
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'CASH_SESSION_OPEN');
});

test('close computes expected cash from CASH sales only and stores the difference', async () => {
  const { cashier$, product } = await setup();
  const { id } = (await openCash(cashier$, 50000)).body.data;
  assert.equal((await sell(cashier$, product, 21, 'CASH')).status, 201);
  assert.equal((await sell(cashier$, product, 10, 'CARD')).status, 201);

  const summary = (await cashier$.get(`/cash/${id}/summary`)).body.data;
  assert.deepEqual(
    [summary.salesCount, summary.salesTotal, summary.byMethod.CASH, summary.byMethod.CARD, summary.expectedCash],
    [2, 31000, { count: 1, total: 21000 }, { count: 1, total: 10000 }, 71000],
  );

  const closed = await cashier$.post(`/cash/${id}/close`, { countedCash: 70000 });
  assert.equal(closed.status, 200);
  const { status, expectedCash, difference, closedById } = closed.body.data;
  assert.deepEqual([status, Number(expectedCash), Number(difference)], ['CLOSED', 71000, -1000]);
  assert.ok(closedById);
});

test('closing twice returns CASH_SESSION_CLOSED and selling afterwards needs a new session', async () => {
  const { cashier$, product } = await setup();
  const { id } = (await openCash(cashier$)).body.data;
  assert.equal((await cashier$.post(`/cash/${id}/close`, { countedCash: 0 })).status, 200);
  const again = await cashier$.post(`/cash/${id}/close`, { countedCash: 0 });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'CASH_SESSION_CLOSED');
  assert.equal((await sell(cashier$, product, 1, 'CASH')).body.code, 'CASH_SESSION_REQUIRED');
});

test('a cashier cannot read or close another user session but an admin can', async () => {
  const { cashier$, admin$ } = await setup();
  const { id } = (await openCash(admin$, 10)).body.data;
  assert.equal((await cashier$.get(`/cash/${id}/summary`)).status, 403);
  assert.equal((await cashier$.post(`/cash/${id}/close`, { countedCash: 10 })).status, 403);

  const mine = (await openCash(cashier$, 5)).body.data.id;
  const closed = await admin$.post(`/cash/${mine}/close`, { countedCash: 5 });
  assert.equal(closed.status, 200);
  assert.equal(Number(closed.body.data.difference), 0);
});

test('only managers list sessions, with the user name', async () => {
  const { cashier$, admin$, cashier } = await setup();
  await openCash(cashier$);
  assert.equal((await cashier$.get('/cash')).status, 403);
  const res = await admin$.get('/cash?status=OPEN');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.items[0].user.name, cashier.name);
});

test('synced sales from a node do not require a session', async () => {
  const { company, cashier, product } = await setup();
  const node = await prisma.node.create({ data: { companyId: company.id, name: 'Sec', role: 'SECONDARY' } });
  const sale = await salesService.createSale(
    { companyId: company.id, items: [{ productId: product.id, quantity: 1 }] },
    cashier.id,
    { nodeId: node.id },
  );
  assert.equal(sale.cashSessionId, null);
});

test('replaying a recorded sale after the session closed returns the original sale', async () => {
  const { cashier$, product, company } = await setup();
  const { id } = (await openCash(cashier$)).body.data;
  const body = { items: [{ productId: product.id, quantity: 2 }], idempotency_key: 'replay-key-1' };
  const first = await cashier$.post('/sales', body);
  assert.equal(first.status, 201);
  await cashier$.post(`/cash/${id}/close`, { countedCash: 2000 });

  const replay = await cashier$.post('/sales', body);
  assert.equal(replay.status, 201);
  assert.equal(replay.body.data.id, first.body.data.id);
  const stock = await prisma.inventoryStock.findUnique({
    where: { companyId_productId: { companyId: company.id, productId: product.id } },
  });
  assert.equal(Number(stock.quantity), 48);
});

test('closing keeps the opening notes and appends the closing ones', async () => {
  const { cashier$ } = await setup();
  const { id } = (await cashier$.post('/cash/open', { openingAmount: 0, notes: 'abre' })).body.data;
  const closed = await cashier$.post(`/cash/${id}/close`, { countedCash: 0, notes: 'cierra' });
  assert.equal(closed.body.data.notes, 'abre | cierra');
});
