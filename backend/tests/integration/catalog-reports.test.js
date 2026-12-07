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

test('PATCH product accepts a partial body', async () => {
  const { tokens, product } = await createCompany();
  const res = await api(server.baseUrl, tokens.admin).patch(`/products/${product.id}`, { price: 2000 });
  assert.equal(res.status, 200);
  assert.equal(Number(res.body.data.price), 2000);
  assert.equal(res.body.data.name, product.name);
});

test('PATCH product rejects a tax rate outside 0, 5 and 19', async () => {
  const { tokens, product } = await createCompany();
  const http = api(server.baseUrl, tokens.admin);
  assert.equal((await http.patch(`/products/${product.id}`, { taxRate: 7 })).status, 400);
  const ok = await http.patch(`/products/${product.id}`, { taxRate: 5 });
  assert.equal(ok.body.data.taxRate, 5);
});

test('products default to 19% IVA', async () => {
  const { tokens } = await createCompany();
  const res = await api(server.baseUrl, tokens.admin).post('/products', { name: 'Nuevo', code: 'NEW-IVA', unit: 'UNIT', price: 10 });
  assert.equal(res.body.data.taxRate, 19);
});

test('company receipt fields are saved and blanks become null', async () => {
  const { tokens, company } = await createCompany();
  const http = api(server.baseUrl, tokens.admin);
  const res = await http.patch('/companies/me', { name: company.name, nit: '900123456-7', address: 'Calle 1 # 2-3', phone: '' });
  assert.equal(res.status, 200);
  assert.deepEqual(
    [res.body.data.nit, res.body.data.address, res.body.data.phone],
    ['900123456-7', 'Calle 1 # 2-3', null],
  );
});

test('cashier reads only the receipt header, not the company admin endpoint', async () => {
  const { tokens, company } = await createCompany();
  await api(server.baseUrl, tokens.admin).patch('/companies/me', { name: company.name, nit: '900123456-7' });
  const http = api(server.baseUrl, tokens.cashier);
  const res = await http.get('/companies/me/receipt');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { name: company.name, nit: '900123456-7', address: null, phone: null, ivaResponsible: true, logo: null });
  assert.equal((await http.get('/companies/me')).status, 403);
});

test('cashier cannot create products', async () => {
  const { tokens } = await createCompany();
  const res = await api(server.baseUrl, tokens.cashier).post('/products', { name: 'Nuevo', code: 'NEW-1', unit: 'UNIT', price: 10 });
  assert.equal(res.status, 403);
});

test('admin creates a product and invalid input is rejected', async () => {
  const { tokens, company } = await createCompany();
  const http = api(server.baseUrl, tokens.admin);
  const ok = await http.post('/products', { name: 'Nuevo', code: 'NEW-1', unit: 'UNIT', price: 10 });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.companyId, company.id);
  const bad = await http.post('/products', { name: 'Nuevo', code: 'NEW-2', unit: 'LITER', price: 10 });
  assert.equal(bad.status, 400);
});

test('product cannot reference a provider of another company', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const provider = await prisma.provider.create({ data: { companyId: b.company.id, name: 'Ajeno' } });
  const res = await api(server.baseUrl, a.tokens.admin).post('/products', {
    name: 'Nuevo', code: 'NEW-3', unit: 'UNIT', price: 10, providerId: provider.id,
  });
  assert.equal(res.status, 404);
});

test('worker cannot delete customers', async () => {
  const { tokens, company } = await createCompany();
  const customer = await prisma.customer.create({ data: { companyId: company.id, name: 'Cliente' } });
  const res = await api(server.baseUrl, tokens.worker).del(`/customers/${customer.id}`);
  assert.equal(res.status, 403);
});

test('customer create ignores a companyId in the body', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const res = await api(server.baseUrl, a.tokens.cashier).post('/customers', { name: 'Cliente', companyId: b.company.id });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.companyId, a.company.id);
});

test('customer of another company is not found on update', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const customer = await prisma.customer.create({ data: { companyId: b.company.id, name: 'Ajeno' } });
  const res = await api(server.baseUrl, a.tokens.admin).patch(`/customers/${customer.id}`, { name: 'Robado' });
  assert.equal(res.status, 404);
});

test('deleting a customer with sales returns 409 IN_USE', async () => {
  const { tokens, company, product } = await createCompany();
  const customer = await prisma.customer.create({ data: { companyId: company.id, name: 'Cliente' } });
  const cashier$ = api(server.baseUrl, tokens.cashier);
  await openCash(cashier$);
  const sale = await cashier$.post('/sales', {
    items: [{ productId: product.id, quantity: 1 }],
    customer_id: customer.id,
  });
  assert.equal(sale.status, 201);
  const res = await api(server.baseUrl, tokens.admin).del(`/customers/${customer.id}`);
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'IN_USE');
});

test('inventory summary lists only active products', async () => {
  const { tokens, product } = await createCompany();
  await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
  const res = await api(server.baseUrl, tokens.admin).get('/reports/inventory-summary');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.items.length, 0);
});

test('PATCH product rejects a blank price and keeps the old one', async () => {
  const { tokens, product } = await createCompany();
  const http = api(server.baseUrl, tokens.admin);
  const res = await http.patch(`/products/${product.id}`, { price: '' });
  assert.equal(res.status, 400);
  const after = await prisma.product.findUnique({ where: { id: product.id } });
  assert.equal(Number(after.price), Number(product.price));
});

test('PATCH product with blank providerId clears the provider', async () => {
  const { tokens, product } = await createCompany();
  const res = await api(server.baseUrl, tokens.admin).patch(`/products/${product.id}`, { providerId: '' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.providerId, null);
});

test('blank optional customer email is stored as null', async () => {
  const { tokens } = await createCompany();
  const res = await api(server.baseUrl, tokens.cashier).post('/customers', { name: 'Cliente', email: '' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.email, null);
});

test('tax summary groups by rate, nets returns and excludes voided sales', async () => {
  const { tokens, company, product } = await createCompany();
  const exempt = await prisma.product.create({
    data: { companyId: company.id, name: 'Exento', code: `EX-${company.id.slice(0, 6)}`, unit: 'UNIT', price: 500, taxRate: 0 },
  });
  await prisma.inventoryStock.create({ data: { companyId: company.id, productId: exempt.id, quantity: 10 } });
  const cashier$ = api(server.baseUrl, tokens.cashier);
  const admin$ = api(server.baseUrl, tokens.admin);
  await openCash(cashier$);
  await openCash(admin$);

  const taxed = await cashier$.post('/sales', { items: [{ productId: product.id, quantity: 2 }] });
  await cashier$.post('/sales', { items: [{ productId: exempt.id, quantity: 1 }] });
  const voided = await cashier$.post('/sales', { items: [{ productId: product.id, quantity: 1 }] });
  assert.equal((await admin$.post(`/sales/${voided.body.data.id}/void`, { reason: 'Error de digitación' })).status, 200);
  const line = await prisma.saleItem.findFirst({ where: { saleId: taxed.body.data.id } });
  const ret = await admin$.post(`/sales/${taxed.body.data.id}/returns`, {
    items: [{ saleItemId: line.id, quantity: 1 }],
    refundMethod: 'CASH',
  });
  assert.equal(ret.status, 201);

  const historic = await cashier$.post('/sales', { items: [{ productId: exempt.id, quantity: 1 }] });
  await prisma.saleItem.updateMany({
    where: { saleId: historic.body.data.id },
    data: { taxRate: 0, baseAmount: 0, taxAmount: 0 },
  });
  await prisma.sale.update({ where: { id: historic.body.data.id }, data: { taxTotal: 0 } });

  const tax = await admin$.get('/reports/tax-summary');
  assert.equal(tax.status, 200);
  assert.deepEqual(tax.body.data, {
    rows: [
      { rate: 0, base: 500, tax: 0, total: 500 },
      { rate: 19, base: 1680.67, tax: 319.33, total: 2000 },
    ],
    returns: { base: 840.33, tax: 159.67, total: 1000 },
    net: { base: 1340.34, tax: 159.66, total: 1500 },
    historic: { count: 1, total: 500 },
  });

  const days = await admin$.get('/reports/sales-by-day');
  assert.deepEqual(days.body.data.map(({ gross, returns, net, count }) => ({ gross, returns, net, count })), [
    { gross: 3000, returns: 1000, net: 2000, count: 3 },
  ]);
  assert.equal((await api(server.baseUrl, tokens.cashier).get('/reports/tax-summary')).status, 403);
});
