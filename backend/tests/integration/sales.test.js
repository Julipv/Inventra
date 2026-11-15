require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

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

const setup = async (options = { stock: 5, price: 1000 }) => {
  const ctx = await createCompany(options);
  const http = api(server.baseUrl, ctx.tokens.cashier);
  await openCash(http);
  return { ...ctx, http };
};

test('server price wins over client unitPrice', async () => {
  const { http, product } = await setup();
  const res = await http.post('/sales', {
    items: [{ productId: product.id, quantity: 2, unitPrice: 1 }],
    unitPrice: 1,
    total: 1,
    paid_amount: 5000,
  });
  assert.equal(res.status, 201);
  assert.equal(Number(res.body.data.total), 2000);
  assert.equal(Number(res.body.data.changeAmount), 3000);
  assert.equal(Number(res.body.data.items[0].unitPrice), 1000);
});

test('price-inclusive IVA is split per line and summed on the sale', async () => {
  const { http, product } = await setup({ stock: 5, price: 10500, taxRate: 5 });
  const res = await http.post('/sales', { items: [{ productId: product.id, quantity: 2 }], payment_method: 'CARD' });
  assert.equal(res.status, 201);
  const { subtotal, taxTotal, total, items } = res.body.data;
  assert.deepEqual([Number(subtotal), Number(taxTotal), Number(total)], [20000, 1000, 21000]);
  assert.deepEqual(
    [items[0].taxRate, Number(items[0].baseAmount), Number(items[0].taxAmount)],
    [5, 20000, 1000],
  );
});

test('company that is not IVA responsible sells without tax, and flipping back restores it', async () => {
  const { http, product, company, tokens } = await setup({ stock: 5, price: 10500, taxRate: 19 });
  const admin = api(server.baseUrl, tokens.admin);
  const sell = () => http.post('/sales', { items: [{ productId: product.id, quantity: 1 }], payment_method: 'CARD' });

  await admin.patch('/companies/me', { name: company.name, ivaResponsible: false });
  const exempt = (await sell()).body.data;
  assert.deepEqual([Number(exempt.taxTotal), Number(exempt.subtotal), exempt.items[0].taxRate], [0, 10500, 0]);

  await admin.patch('/companies/me', { name: company.name, ivaResponsible: true });
  const taxed = (await sell()).body.data;
  assert.deepEqual([Number(taxed.taxTotal), taxed.items[0].taxRate], [1676.47, 19]);
});

test('master can sell twice in a row', async () => {
  const { http, product } = await setup();
  const sale = () => http.post('/sales', { items: [{ productId: product.id, quantity: 1 }], paid_amount: 1000 });
  assert.equal((await sale()).status, 201);
  assert.equal((await sale()).status, 201);
});

test('same idempotency_key returns the same sale and decrements stock once', async () => {
  const { http, company, product } = await setup();
  const body = { items: [{ productId: product.id, quantity: 2 }], paid_amount: 2000, idempotency_key: randomUUID() };
  const first = await http.post('/sales', body);
  const second = await http.post('/sales', body);
  assert.equal(first.body.data.id, second.body.data.id);
  assert.equal(await stockOf(company, product), 3);
  assert.equal(await prisma.syncQueueEntry.count({ where: { companyId: company.id, entityId: first.body.data.id } }), 1);
});

test('concurrent sales for the last units: one wins, one gets INSUFFICIENT_STOCK', async () => {
  const { http, product } = await setup();
  const sale = () => http.post('/sales', { items: [{ productId: product.id, quantity: 3 }], paid_amount: 3000 });
  const results = await Promise.all([sale(), sale()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
  assert.equal(results.find((r) => r.status === 400).body.code, 'INSUFFICIENT_STOCK');
});

test('repeated products are merged into one line', async () => {
  const { http, product } = await setup();
  const res = await http.post('/sales', {
    items: [{ productId: product.id, quantity: 2 }, { productId: product.id, quantity: 2 }],
    paid_amount: 4000,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.items.length, 1);
  assert.equal(Number(res.body.data.items[0].quantity), 4);
});

test('invalid payment method is a validation error', async () => {
  const { http, product } = await setup();
  const res = await http.post('/sales', { items: [{ productId: product.id, quantity: 1 }], payment_method: 'BITCOIN' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('unknown sale is 404', async () => {
  const { http } = await setup();
  assert.equal((await http.get(`/sales/${randomUUID()}`)).status, 404);
});

test('list sales paginates with a cursor', async () => {
  const { http, product } = await setup();
  for (let i = 0; i < 2; i += 1) {
    await http.post('/sales', { items: [{ productId: product.id, quantity: 1 }], paid_amount: 1000 });
  }
  const page1 = await http.get('/sales?limit=1');
  assert.equal(page1.body.data.items.length, 1);
  assert.ok(page1.body.data.nextCursor);
  const page2 = await http.get(`/sales?limit=1&cursor=${page1.body.data.nextCursor}`);
  assert.equal(page2.body.data.items.length, 1);
  assert.notEqual(page2.body.data.items[0].id, page1.body.data.items[0].id);
  assert.equal(page2.body.data.nextCursor, null);
});

test('concurrent requests with the same idempotency_key return one sale', async () => {
  const { http, company, product } = await setup();
  const body = { items: [{ productId: product.id, quantity: 3 }], paid_amount: 3000, idempotency_key: randomUUID() };
  const results = await Promise.all([http.post('/sales', body), http.post('/sales', body)]);
  assert.ok(results.every((r) => r.status === 201 || r.status === 200));
  assert.equal(results[0].body.data.id, results[1].body.data.id);
  assert.equal(await stockOf(company, product), 2);
});

test('quantity with more than 2 decimals is rejected', async () => {
  const { http, product } = await setup();
  const res = await http.post('/sales', { items: [{ productId: product.id, quantity: 1.005 }] });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('audit shows a sale as one event with its products', async () => {
  const { http, product, tokens } = await setup();
  const res = await http.post('/sales', { items: [{ productId: product.id, quantity: 2 }], payment_method: 'CARD' });
  assert.equal(res.status, 201);
  const events = (await api(server.baseUrl, tokens.admin).get('/audit/recent')).body.data;
  const sales = events.filter((e) => e.type === 'SALE');
  assert.equal(sales.length, 1);
  assert.deepEqual(sales[0].details.items.map((i) => i.quantity), [2]);
  assert.equal(events.some((e) => e.type === 'INVENTORY_MOVEMENT' && e.action === 'SALE'), false);
});
