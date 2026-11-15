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
