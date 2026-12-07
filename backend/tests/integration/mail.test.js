require('../helpers/env');
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const transport = require('../../src/modules/mail/mail.transport');
const { startServer, createCompany, cleanupCompanies, api, openCash } = require('../helpers/fixtures');

// Transporte SMTP falso: guarda lo que se enviaría, o falla con el error indicado.
let sent;
let failWith;
const realCreate = transport.create;
let server;

before(async () => {
  server = await startServer();
  transport.create = (settings, password) => ({
    sendMail: async (message) => {
      if (failWith) throw failWith;
      sent.push({ settings, password, message });
    },
  });
});

beforeEach(() => {
  sent = [];
  failWith = null;
});

after(async () => {
  transport.create = realCreate;
  await cleanupCompanies();
  await prisma.$disconnect();
  await server.close();
});

const SETTINGS = {
  enabled: true,
  host: 'smtp.gmail.com',
  port: 465,
  security: 'TLS',
  username: 'tienda@gmail.com',
  password: 'abcd efgh ijkl mnop',
};
const PDF = Buffer.from('%PDF-1.3\n%prueba\n').toString('base64');

const setup = async () => {
  const ctx = await createCompany({ stock: 20, price: 1000, taxRate: 0 });
  const admin$ = api(server.baseUrl, ctx.tokens.admin);
  const cashier$ = api(server.baseUrl, ctx.tokens.cashier);
  await openCash(cashier$);
  const customer = await prisma.customer.create({ data: { companyId: ctx.company.id, name: 'Don Manolo' } });
  const sale = await cashier$.post('/sales', {
    items: [{ productId: ctx.product.id, quantity: 1 }],
    payment_method: 'CASH',
    customer_id: customer.id,
  });
  assert.equal(sale.status, 201);
  return { ...ctx, admin$, cashier$, customer, sale: sale.body.data };
};

test('only the admin configures mail, and the password never comes back', async () => {
  const { admin$, cashier$, company } = await setup();
  assert.equal((await cashier$.put('/mail/settings', SETTINGS)).status, 403);
  assert.equal((await cashier$.get('/mail/settings')).status, 403);

  const saved = await admin$.put('/mail/settings', SETTINGS);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.hasPassword, true);
  assert.equal(JSON.stringify(saved.body).includes(SETTINGS.password), false);

  const read = await admin$.get('/mail/settings');
  assert.equal(read.body.data.password, undefined);
  assert.equal(read.body.data.passwordEncrypted, undefined);

  const row = await prisma.mailSettings.findUnique({ where: { companyId: company.id } });
  assert.ok(row.passwordEncrypted && !row.passwordEncrypted.includes('abcd'), 'stored encrypted');

  // Guardar sin contraseña conserva la anterior.
  const { password, ...withoutPassword } = SETTINGS;
  await admin$.put('/mail/settings', { ...withoutPassword, port: 587, security: 'STARTTLS' });
  assert.equal((await prisma.mailSettings.findUnique({ where: { companyId: company.id } })).passwordEncrypted, row.passwordEncrypted);

  assert.deepEqual((await cashier$.get('/mail/status')).body.data, { enabled: true });
});

test('enabling mail without a password is rejected', async () => {
  const { admin$ } = await setup();
  const { password, ...withoutPassword } = SETTINGS;
  const res = await admin$.put('/mail/settings', withoutPassword);
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'MAIL_PASSWORD_REQUIRED');
});

test('a cashier sends the receipt PDF, saves the customer email and it shows in the audit', async () => {
  const { admin$, cashier$, sale, customer } = await setup();
  await admin$.put('/mail/settings', SETTINGS);

  const res = await cashier$.post('/mail/receipt', { saleId: sale.id, to: 'Manolo@Example.com', saveToCustomer: true, pdfBase64: PDF });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { to: 'manolo@example.com', savedToCustomer: true });

  assert.equal(sent.length, 1);
  const { message, password } = sent[0];
  assert.equal(password, SETTINGS.password);
  assert.equal(message.to, 'manolo@example.com');
  assert.match(message.subject, new RegExp(`Comprobante ${sale.numberPrefix}-${sale.number} — `));
  assert.equal(message.attachments[0].contentType, 'application/pdf');
  assert.equal(message.attachments[0].content.subarray(0, 5).toString(), '%PDF-');
  assert.match(message.text, /Don Manolo/);

  assert.equal((await prisma.customer.findUnique({ where: { id: customer.id } })).email, 'manolo@example.com');

  const audit = await admin$.get('/audit/recent');
  const email = audit.body.data.find((e) => e.type === 'EMAIL');
  assert.equal(email.status, 'SENT');
  assert.equal(email.details.recipient, 'manolo@example.com');
  assert.equal(JSON.stringify(email).includes('%PDF'), false, 'no content in the audit');
});

test('SMTP failures give a clear error, are logged and leave the sale intact', async () => {
  const { admin$, cashier$, sale } = await setup();
  await admin$.put('/mail/settings', SETTINGS);

  failWith = Object.assign(new Error('Invalid login: 535 5.7.8'), { code: 'EAUTH', responseCode: 535 });
  const auth = await cashier$.post('/mail/receipt', { saleId: sale.id, to: 'a@b.co', pdfBase64: PDF });
  assert.equal(auth.status, 502);
  assert.equal(auth.body.code, 'MAIL_AUTH_FAILED');
  assert.match(auth.body.message, /Gmail rechazó la contraseña.*contraseña de aplicación/);

  failWith = Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'EDNS' });
  const offline = await cashier$.post('/mail/receipt', { saleId: sale.id, to: 'a@b.co', pdfBase64: PDF });
  assert.equal(offline.body.code, 'MAIL_UNREACHABLE');

  const logs = await prisma.emailLog.findMany({ where: { saleId: sale.id } });
  assert.deepEqual(logs.map((l) => l.status), ['FAILED', 'FAILED']);
  assert.equal((await prisma.sale.findUnique({ where: { id: sale.id } })).status, 'COMPLETED');
});

test('receipts are refused when mail is off, the file is not a PDF or the sale is from another company', async () => {
  const { admin$, cashier$, sale } = await setup();
  const off = await cashier$.post('/mail/receipt', { saleId: sale.id, to: 'a@b.co', pdfBase64: PDF });
  assert.equal(off.status, 409);
  assert.equal(off.body.code, 'MAIL_DISABLED');

  await admin$.put('/mail/settings', SETTINGS);
  const notPdf = await cashier$.post('/mail/receipt', { saleId: sale.id, to: 'a@b.co', pdfBase64: Buffer.from('<html>').toString('base64') + 'AAAAAAAAAAAA' });
  assert.equal(notPdf.body.code, 'INVALID_PDF');

  const other = await setup();
  await other.admin$.put('/mail/settings', SETTINGS);
  assert.equal((await other.cashier$.post('/mail/receipt', { saleId: sale.id, to: 'a@b.co', pdfBase64: PDF })).status, 404);
  assert.equal(sent.length, 0);
});

test('the admin sends a test email', async () => {
  const { admin$, cashier$ } = await setup();
  await admin$.put('/mail/settings', SETTINGS);
  assert.equal((await cashier$.post('/mail/test', { to: 'a@b.co' })).status, 403);
  const res = await admin$.post('/mail/test', { to: 'a@b.co' });
  assert.equal(res.status, 200);
  assert.equal(sent[0].message.to, 'a@b.co');
});

test('the sender is the business email with the company name, and the test goes there by default', async () => {
  const { admin$, company } = await setup();
  const saved = await admin$.put('/mail/settings', SETTINGS);
  assert.equal(saved.body.data.fromAddress, SETTINGS.username);

  const res = await admin$.post('/mail/test', {});
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { to: SETTINGS.username });
  assert.deepEqual(sent[0].message.from, { name: company.name, address: SETTINGS.username });
});
