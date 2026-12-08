require('../helpers/env');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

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
  await server.close();
  await prisma.$disconnect();
});

test('GET /health responde estado sin diagnosticos', async () => {
  const { status, body } = await api(baseUrl).get('/health');
  assert.equal(status, 200);
  assert.deepEqual(body, { status: 'ok', database: 'connected' });
});

test('GET /docs.json se sirve fuera de producción', async () => {
  const { status } = await api(baseUrl).get('/docs.json');
  assert.equal(status, 200);
});

test('una ruta inexistente responde 404', async () => {
  const { status } = await api(baseUrl).get('/nope');
  assert.equal(status, 404);
});

test('un JSON inválido responde 400', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad',
  });
  assert.equal(res.status, 400);
});

test('un token con tokenVersion anterior queda revocado', async () => {
  const { admin, tokens } = await createCompany();
  assert.equal((await api(baseUrl, tokens.admin).get('/users')).status, 200);

  await prisma.user.update({ where: { id: admin.id }, data: { tokenVersion: 1 } });

  const { status, body } = await api(baseUrl, tokens.admin).get('/users');
  assert.equal(status, 401);
  assert.equal(body.code, 'SESSION_REVOKED');

  const stale = jwt.sign(
    { sub: admin.id, companyId: admin.companyId, role: admin.role, tv: 0 },
    process.env.JWT_SECRET,
    { issuer: 'ivystock-local', audience: 'ivystock-desktop' },
  );
  assert.equal((await api(baseUrl, stale).get('/users')).body.code, 'SESSION_REVOKED');
});
