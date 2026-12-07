require('../helpers/env');
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const { encrypt, decrypt } = require('../../src/core/security/secretBox');

const original = process.env.JWT_SECRET;
afterEach(() => {
  process.env.JWT_SECRET = original;
});

test('secretBox cifra y descifra sin dejar el texto a la vista', () => {
  const sealed = encrypt('clave de aplicación ñ');
  assert.ok(!sealed.includes('clave'));
  assert.notEqual(encrypt('x'), encrypt('x'), 'cada cifrado usa un IV nuevo');
  assert.equal(decrypt(sealed), 'clave de aplicación ñ');
});

test('secretBox no descifra datos alterados ni con otra llave', () => {
  const sealed = encrypt('secreto');
  const [v, iv, tag, data] = sealed.split(':');
  const flipped = Buffer.from(data, 'base64');
  flipped[0] ^= 1;
  assert.equal(decrypt([v, iv, tag, flipped.toString('base64')].join(':')), null);
  assert.equal(decrypt('basura'), null);
  process.env.JWT_SECRET = 'otra-llave-'.padEnd(64, 'y');
  assert.equal(decrypt(sealed), null);
});
