require('../helpers/env');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { z } = require('zod');

const validate = require('../../src/core/validation/validate');
const { runSerializable } = require('../../src/core/database/serializable');
const prisma = require('../../src/core/database/prisma');

const stubTransaction = (t) => {
  const original = prisma.$transaction;
  prisma.$transaction = (fn) => fn({});
  t.after(() => {
    prisma.$transaction = original;
  });
};

const schema = z.object({ name: z.string().min(2) });

after(() => prisma.$disconnect());

test('validate returns the parsed value for valid input', () => {
  assert.deepEqual(validate(schema, { name: 'ok' }), { name: 'ok' });
});

test('validate throws a 400 VALIDATION_ERROR prefixed by the failing path', () => {
  assert.throws(
    () => validate(schema, { name: 'x' }),
    (error) =>
      error.statusCode === 400 && error.code === 'VALIDATION_ERROR' && error.message.startsWith('name: '),
  );
});

test('runSerializable retries serialization failures until it succeeds', async (t) => {
  stubTransaction(t);
  let calls = 0;
  const result = await runSerializable(async () => {
    calls += 1;
    if (calls < 3) throw Object.assign(new Error('conflict'), { code: 'P2034' });
    return 'done';
  });
  assert.equal(result, 'done');
  assert.equal(calls, 3);
});

test('runSerializable throws TX_CONFLICT once retries are exhausted', async (t) => {
  stubTransaction(t);
  await assert.rejects(
    runSerializable(async () => {
      throw new Error('could not serialize access (40001)');
    }),
    (error) => error.statusCode === 409 && error.code === 'TX_CONFLICT',
  );
});

test('runSerializable does not retry other errors', async (t) => {
  stubTransaction(t);
  await assert.rejects(runSerializable(async () => { throw new Error('boom'); }), /boom/);
});

test('el anuncio sale por la red de cada tarjeta del equipo', () => {
  const os = require('os');
  const original = os.networkInterfaces;
  os.networkInterfaces = () => ({ eth: [{ family: 'IPv4', internal: false, address: '192.168.1.10', netmask: '255.255.255.0' }] });
  try {
    const { broadcastTargets } = require('../../src/core/network/beacon');
    assert.deepEqual(broadcastTargets(), ['255.255.255.255', '192.168.1.255']);
  } finally {
    os.networkInterfaces = original;
  }
});
