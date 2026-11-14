require('../helpers/env');
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const { assertJwtSecret } = require('../../src/core/security/tokens');

const original = { NODE_ENV: process.env.NODE_ENV, JWT_SECRET: process.env.JWT_SECRET };

afterEach(() => {
  process.env.NODE_ENV = original.NODE_ENV;
  process.env.JWT_SECRET = original.JWT_SECRET;
});

const inProduction = (secret) => {
  process.env.NODE_ENV = 'production';
  if (secret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = secret;
};

test('assertJwtSecret rechaza secretos faltantes, cortos o de ejemplo en produccion', () => {
  for (const secret of [undefined, 'short', 'inventra-dev-secret-change-me', 'replace-me-with-a-64-byte-hex-secret']) {
    inProduction(secret);
    assert.throws(assertJwtSecret, Error);
  }
});

test('assertJwtSecret acepta un secreto hexadecimal de 64 caracteres en produccion', () => {
  inProduction('a1'.repeat(32));
  assert.doesNotThrow(assertJwtSecret);
});

test('assertJwtSecret no exige nada fuera de produccion', () => {
  process.env.NODE_ENV = 'development';
  delete process.env.JWT_SECRET;
  assert.doesNotThrow(assertJwtSecret);
});
