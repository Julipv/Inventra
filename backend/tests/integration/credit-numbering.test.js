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

const setup = async () => {
  const ctx = await createCompany({ stock: 50, price: 1000, taxRate: 0 });
  const cashier$ = api(server.baseUrl, ctx.tokens.cashier);
  await openCash(cashier$);
  const customer = await prisma.customer.create({ data: { companyId: ctx.company.id, name: 'Doña Rosa' } });
  return { ...ctx, cashier$, admin$: api(server.baseUrl, ctx.tokens.admin), customer };
};

const sell = (http, product, body = {}) =>
  http.post('/sales', { items: [{ productId: product.id, quantity: 1 }], payment_method: 'CASH', ...body });

test('sales get consecutive numbers with the company prefix', async () => {
  const { cashier$, admin$, product, company } = await setup();
  await admin$.patch('/companies/me', { name: company.name, salePrefix: 'pos' });
  const first = await sell(cashier$, product);
  const second = await sell(cashier$, product);
  assert.equal(first.status, 201);
  assert.deepEqual([first.body.data.numberPrefix, first.body.data.number], ['POS', 1]);
  assert.equal(second.body.data.number, 2);
});

test('a replayed idempotency key keeps its number', async () => {
  const { cashier$, product } = await setup();
  const first = await sell(cashier$, product, { idempotency_key: 'same-key-123' });
  const again = await sell(cashier$, product, { idempotency_key: 'same-key-123' });
  assert.equal(again.body.data.number, first.body.data.number);
  assert.equal((await sell(cashier$, product)).body.data.number, first.body.data.number + 1);
});

test('line discounts lower the total', async () => {
  const { cashier$, product } = await setup();
  const res = await cashier$.post('/sales', { items: [{ productId: product.id, quantity: 2, discount: 300 }] });
  assert.equal(res.status, 201);
  assert.equal(Number(res.body.data.total), 1700);
  assert.equal(Number(res.body.data.discountTotal), 300);
  assert.equal(Number(res.body.data.items[0].discount), 300);
});

test('a credit sale needs a customer', async () => {
  const { cashier$, product } = await setup();
  const res = await sell(cashier$, product, { payment_method: 'CREDIT' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'CREDIT_REQUIRES_CUSTOMER');
});

test('credit sales add to the balance and payments reduce it and enter the cash', async () => {
  const { cashier$, admin$, product, customer } = await setup();
  await sell(cashier$, product, { payment_method: 'CREDIT', customer_id: customer.id });
  await sell(cashier$, product, { payment_method: 'CREDIT', customer_id: customer.id });

  const list = await cashier$.get('/customers');
  assert.equal(list.body.data.find((c) => c.id === customer.id).balance, 2000);

  const tooMuch = await cashier$.post(`/customers/${customer.id}/payments`, { amount: 2500 });
  assert.equal(tooMuch.status, 400);
  assert.equal(tooMuch.body.code, 'PAYMENT_EXCEEDS_BALANCE');

  const paid = await cashier$.post(`/customers/${customer.id}/payments`, { amount: 1500, method: 'CASH' });
  assert.equal(paid.status, 201);

  const account = await cashier$.get(`/customers/${customer.id}/account`);
  assert.equal(account.body.data.balance, 500);
  assert.equal(account.body.data.sales.length, 2);
  assert.equal(account.body.data.payments.length, 1);

  const session = (await cashier$.get('/cash/current')).body.data;
  const summary = await admin$.get(`/cash/${session.id}/summary`);
  assert.equal(summary.body.data.creditPaymentsCash, 1500);
  assert.equal(summary.body.data.expectedCash, 1500);
  assert.equal(summary.body.data.byMethod.CREDIT.total, 2000);
});

test('returning a credit sale to the original method lowers the debt', async () => {
  const { cashier$, admin$, product, customer } = await setup();
  const sale = (await sell(cashier$, product, { payment_method: 'CREDIT', customer_id: customer.id })).body.data;
  await openCash(admin$);
  const ret = await admin$.post(`/sales/${sale.id}/returns`, {
    items: [{ saleItemId: sale.items[0].id, quantity: 1 }],
    refundMethod: 'ORIGINAL',
  });
  assert.equal(ret.status, 201);
  assert.equal((await cashier$.get(`/customers/${customer.id}/account`)).body.data.balance, 0);
});

test('cashiers do not see product costs', async () => {
  const { cashier$, admin$, product } = await setup();
  await admin$.patch(`/products/${product.id}`, { cost: 600, minStock: 10 });
  const asCashier = (await cashier$.get('/products')).body.data.find((p) => p.id === product.id);
  const asAdmin = (await admin$.get('/products')).body.data.find((p) => p.id === product.id);
  assert.equal('cost' in asCashier, false);
  assert.equal(Number(asAdmin.cost), 600);
});
