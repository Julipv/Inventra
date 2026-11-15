require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const { hashPassword } = require('../../src/core/security/passwords');
const { startServer, createCompany, cleanupCompanies, api } = require('../helpers/fixtures');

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
  const ctx = await createCompany();
  await prisma.user.update({ where: { id: ctx.admin.id }, data: { passwordHash: await hashPassword('old-password') } });
  return { ...ctx, admin$: api(server.baseUrl, ctx.tokens.admin), anon$: api(server.baseUrl) };
};

test('logout revoca el token del usuario', async () => {
  const { admin$ } = await setup();
  assert.equal((await admin$.post('/auth/logout')).status, 200);

  const res = await admin$.get('/auth/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'SESSION_REVOKED');
});

test('cambiar contraseña propia entrega token nuevo y revoca el anterior', async () => {
  const { admin, admin$, anon$ } = await setup();
  const res = await admin$.patch('/auth/me/password', { currentPassword: 'old-password', newPassword: 'new-password' });
  assert.equal(res.status, 200);

  assert.equal((await api(server.baseUrl, res.body.data.token).get('/auth/me')).status, 200);
  assert.equal((await admin$.get('/auth/me')).body.code, 'SESSION_REVOKED');
  assert.equal((await anon$.post('/auth/login', { username: admin.username, password: 'new-password' })).status, 200);
});

test('cambiar contraseña con la actual incorrecta devuelve WRONG_PASSWORD', async () => {
  const { admin$ } = await setup();
  const res = await admin$.patch('/auth/me/password', { currentPassword: 'nope-nope', newPassword: 'new-password' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'WRONG_PASSWORD');
});

test('contraseña de 73 caracteres se rechaza', async () => {
  const { admin$ } = await setup();
  const res = await admin$.patch('/auth/me/password', { currentPassword: 'old-password', newPassword: 'a'.repeat(73) });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('usuario que no es texto devuelve 400 y no 500', async () => {
  const { anon$ } = await setup();
  assert.equal((await anon$.post('/auth/login', { username: {}, password: 'x' })).status, 400);
});

test('se inicia sesión con el usuario sin importar mayúsculas', async () => {
  const { admin, admin$, anon$ } = await setup();
  await admin$.patch('/auth/me/password', { currentPassword: 'old-password', newPassword: 'new-password' });
  const res = await anon$.post('/auth/login', { username: admin.username.toUpperCase(), password: 'new-password' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user.username, admin.username);
});

test('un usuario repetido se rechaza al crear', async () => {
  const { admin, admin$ } = await setup();
  const res = await admin$.post('/auth/register', {
    name: 'Otra persona',
    email: `otra-${admin.username}@example.com`,
    username: admin.username,
    password: 'password-123',
  });
  assert.equal(res.status, 409);
});

test('reset de contraseña, desactivación y cambio de rol revocan la sesión del objetivo', async () => {
  const { admin$, cashier, worker, tokens } = await setup();
  const revoked = async (token) => (await api(server.baseUrl, token).get('/auth/me')).body?.code === 'SESSION_REVOKED';

  await admin$.patch(`/users/${cashier.id}/password`, { password: 'another-pass' });
  assert.ok(await revoked(tokens.cashier));

  await admin$.patch(`/users/${worker.id}`, { role: 'SUPERVISOR' });
  assert.ok(await revoked(tokens.worker));

  await admin$.patch(`/users/${worker.id}/deactivate`);
  const dbWorker = await prisma.user.findUnique({ where: { id: worker.id } });
  assert.equal(dbWorker.tokenVersion, 2);
});
