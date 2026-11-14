require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const authService = require('../../src/modules/auth/auth.service');

test('setupInitialAdmin toma el advisory lock 814 antes de consultar empresas', async (t) => {
  const original = prisma.$transaction;
  t.after(() => { prisma.$transaction = original; });
  const calls = [];
  const tx = {
    $executeRaw: async (strings, ...values) => calls.push(['lock', strings.join('?'), values]),
    company: { findFirst: async () => { calls.push(['findFirst']); return { id: 'existing' }; } },
  };
  prisma.$transaction = (fn) => fn(tx);

  await assert.rejects(
    authService.setupInitialAdmin({ company_name: 'Acme', admin_name: 'Admin', email: 'a@b.co', password: 'password123' }),
    { statusCode: 409 },
  );

  assert.deepEqual(calls[0], ['lock', 'SELECT pg_advisory_xact_lock(?)', [814]]);
  assert.deepEqual(calls[1], ['findFirst']);
});
