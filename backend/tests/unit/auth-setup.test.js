require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const authService = require('../../src/modules/auth/auth.service');
const { LEGAL_VERSION } = require('../../src/shared/constants/legal.constants');

const body = {
  company_name: 'Acme',
  admin_name: 'Admin',
  username: 'admin',
  email: 'a@b.co',
  password: 'password123',
  acceptTerms: true,
  termsVersion: LEGAL_VERSION,
};

const stubTransaction = (t, tx) => {
  const original = prisma.$transaction;
  t.after(() => { prisma.$transaction = original; });
  prisma.$transaction = (fn) => fn(tx);
};

test('setupInitialAdmin toma el advisory lock 814 antes de consultar empresas', async (t) => {
  const calls = [];
  stubTransaction(t, {
    $executeRaw: async (strings, ...values) => calls.push(['lock', strings.join('?'), values]),
    company: { findFirst: async () => { calls.push(['findFirst']); return { id: 'existing' }; } },
  });

  await assert.rejects(authService.setupInitialAdmin(body), { statusCode: 409 });

  assert.deepEqual(calls[0], ['lock', 'SELECT pg_advisory_xact_lock(?)', [814]]);
  assert.deepEqual(calls[1], ['findFirst']);
});

test('setupInitialAdmin exige aceptar los terminos de la version vigente', async (t) => {
  stubTransaction(t, null);

  for (const terms of [{ acceptTerms: undefined }, { acceptTerms: 'true' }, { termsVersion: '2020-01-01' }]) {
    await assert.rejects(authService.setupInitialAdmin({ ...body, ...terms }), { statusCode: 400, code: 'TERMS_REQUIRED' });
  }
});

test('setupInitialAdmin guarda version, fecha y administrador que aceptaron', async (t) => {
  let accepted;
  stubTransaction(t, {
    $executeRaw: async () => {},
    company: {
      findFirst: async () => null,
      create: async ({ data }) => ({ id: 'company-1', ...data }),
      update: async ({ where, data }) => { accepted = { where, data }; return { id: where.id, ...data }; },
    },
    user: {
      findFirst: async () => null,
      create: async ({ data }) => ({ id: 'admin-1', ...data }),
    },
  });

  const { company } = await authService.setupInitialAdmin(body);

  assert.deepEqual(accepted.where, { id: 'company-1' });
  assert.equal(accepted.data.termsVersion, LEGAL_VERSION);
  assert.equal(accepted.data.termsAcceptedById, 'admin-1');
  assert.ok(accepted.data.termsAcceptedAt instanceof Date);
  assert.equal(company.termsVersion, LEGAL_VERSION);
});
