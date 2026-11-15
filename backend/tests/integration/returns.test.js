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

const stockOf = async ({ company, product }) =>
  Number((await prisma.inventoryStock.findUnique({
    where: { companyId_productId: { companyId: company.id, productId: product.id } },
  })).quantity);

const setup = async ({ price = 1000, taxRate = 0, openingAmount = 0 } = {}) => {
  const ctx = await createCompany({ stock: 10, price, taxRate });
  const admin$ = api(server.baseUrl, ctx.tokens.admin);
  const session = (await openCash(admin$, openingAmount)).body.data;
  return { ...ctx, admin$, session };
};

const sell = async ({ admin$, product }, quantity, payment_method = 'CASH') =>
  (await admin$.post('/sales', { items: [{ productId: product.id, quantity }], payment_method })).body.data;

const returnItems = (http, sale, quantity, refundMethod = 'CASH') =>
  http.post(`/sales/${sale.id}/returns`, { items: [{ saleItemId: sale.items[0].id, quantity }], refundMethod });

test('partial returns restock and reject returning more than sold', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 3);
  assert.equal(await stockOf(ctx), 7);

  const first = await returnItems(ctx.admin$, sale, 2);
  assert.equal(first.status, 201);
  assert.deepEqual([first.body.data.refundMethod, Number(first.body.data.total), first.body.data.items.length], ['CASH', 2000, 1]);

  const second = await returnItems(ctx.admin$, sale, 2);
  assert.equal(second.status, 400);
  assert.equal(second.body.code, 'RETURN_EXCEEDS_SOLD');
  assert.equal(await stockOf(ctx), 9);

  const detail = (await ctx.admin$.get(`/sales/${sale.id}`)).body.data;
  assert.equal(detail.items[0].returnedQuantity, 2);
  assert.equal(detail.returns.length, 1);
  assert.equal(detail.returns[0].items.length, 1);
  assert.equal(detail.returns[0].createdBy.name, ctx.admin.name);
  assert.equal(detail._count.returns, 1);
});

test('a sale with returns cannot be voided', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 2);
  await returnItems(ctx.admin$, sale, 1);
  const res = await ctx.admin$.post(`/sales/${sale.id}/void`, { reason: 'Cliente se arrepintió' });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'SALE_NOT_VOIDABLE');
});

test('voiding a sale whose cash session is closed is rejected and stock is unchanged', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 2);
  await ctx.admin$.post(`/cash/${ctx.session.id}/close`, { countedCash: 2000 });
  const res = await ctx.admin$.post(`/sales/${sale.id}/void`, { reason: 'Error de digitación' });
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'CASH_SESSION_CLOSED');
  assert.equal(await stockOf(ctx), 8);
});

test('voiding restores stock, marks the sale VOIDED and blocks further returns', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 2);
  const res = await ctx.admin$.post(`/sales/${sale.id}/void`, { reason: 'Error de digitación' });
  assert.equal(res.status, 200);
  const { status, voidReason, voidedById, voidedAt, voidedBy } = res.body.data;
  assert.deepEqual([status, voidReason, voidedById, voidedBy.name], ['VOIDED', 'Error de digitación', ctx.admin.id, ctx.admin.name]);
  assert.ok(voidedAt);
  assert.equal(await stockOf(ctx), 10);

  assert.equal((await ctx.admin$.post(`/sales/${sale.id}/void`, { reason: 'Otra vez' })).body.code, 'SALE_NOT_VOIDABLE');
  assert.equal((await returnItems(ctx.admin$, sale, 1)).body.code, 'SALE_NOT_VOIDABLE');
});

test('void needs a reason and cashiers cannot void or return', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 1);
  assert.equal((await ctx.admin$.post(`/sales/${sale.id}/void`, { reason: 'no' })).status, 400);
  const cashier$ = api(server.baseUrl, ctx.tokens.cashier);
  assert.equal((await cashier$.post(`/sales/${sale.id}/void`, { reason: 'Error de digitación' })).status, 403);
  assert.equal((await returnItems(cashier$, sale, 1)).status, 403);
});

test('a cash refund is subtracted from the actor session expected cash', async () => {
  const ctx = await setup({ price: 10500, openingAmount: 50000 });
  const sale = await sell(ctx, 2);
  assert.equal((await returnItems(ctx.admin$, sale, 1)).status, 201);

  const summary = (await ctx.admin$.get(`/cash/${ctx.session.id}/summary`)).body.data;
  assert.deepEqual([summary.refundsCash, summary.refundsOther, summary.expectedCash], [10500, 0, 60500]);
});

test('a cash refund without an open session returns CASH_SESSION_REQUIRED', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 2);
  await ctx.admin$.post(`/cash/${ctx.session.id}/close`, { countedCash: 2000 });
  const res = await returnItems(ctx.admin$, sale, 1, 'ORIGINAL');
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'CASH_SESSION_REQUIRED');
  assert.equal(await stockOf(ctx), 8);
});

test('an ORIGINAL refund keeps the sale method and returns the proportional IVA', async () => {
  const ctx = await setup({ price: 1000, taxRate: 19 });
  const sale = await sell(ctx, 3, 'CARD');
  const res = await returnItems(ctx.admin$, sale, 1, 'ORIGINAL');
  assert.equal(res.status, 201);
  const { refundMethod, total, taxTotal, items: [item] } = res.body.data;
  assert.deepEqual(
    [refundMethod, Number(total), Number(taxTotal), Number(item.amount), Number(item.taxAmount)],
    ['CARD', 1000, 159.66, 1000, 159.66],
  );

  const summary = (await ctx.admin$.get(`/cash/${ctx.session.id}/summary`)).body.data;
  assert.deepEqual([summary.refundsCash, summary.refundsOther], [0, 1000]);
});

const returnInParts = async (ctx, saleQuantity, partQuantity) => {
  const sale = await sell(ctx, saleQuantity);
  const parts = [];
  for (let i = 0; i < 3; i += 1) parts.push((await returnItems(ctx.admin$, sale, partQuantity)).body.data);
  const sum = (key) => Math.round(parts.reduce((acc, part) => acc + Number(part[key]), 0) * 100) / 100;
  return { sale, total: sum('total'), taxTotal: sum('taxTotal') };
};

test('the last partial return refunds exactly what is left of the line', async () => {
  const ctx = await setup({ price: 3333.38 });
  const { sale, total } = await returnInParts(ctx, 0.3, 0.1);
  assert.equal(Number(sale.total), 1000.01);
  assert.equal(total, 1000.01);
});

test('the last partial return refunds exactly what is left of the IVA', async () => {
  const ctx = await setup({ price: 1000, taxRate: 19 });
  const { sale, total, taxTotal } = await returnInParts(ctx, 3, 1);
  assert.deepEqual([total, taxTotal], [3000, Number(sale.taxTotal)]);
  assert.equal(taxTotal, 478.99);
});

test('a blank return reason is stored as null and a cash refund without session explains why', async () => {
  const ctx = await setup();
  const sale = await sell(ctx, 2);
  const res = await ctx.admin$.post(`/sales/${sale.id}/returns`, {
    items: [{ saleItemId: sale.items[0].id, quantity: 1 }], refundMethod: 'CASH', reason: '   ',
  });
  assert.equal(res.body.data.reason, null);

  await ctx.admin$.post(`/cash/${ctx.session.id}/close`, { countedCash: 1000 });
  const blocked = await returnItems(ctx.admin$, sale, 1);
  assert.equal(blocked.body.message, 'Abre la caja antes de hacer un reintegro en efectivo');
});
