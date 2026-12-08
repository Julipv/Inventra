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

test('secretBox lee lo cifrado con la llave del nombre anterior del programa', () => {
  const crypto = require('crypto');
  const { getJwtSecret } = require('../../src/core/security/tokens');
  const k = Buffer.from(crypto.hkdfSync('sha256', getJwtSecret(), 'inventra', 'secret-box', 32));
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', k, iv);
  const data = Buffer.concat([cipher.update('clave vieja', 'utf8'), cipher.final()]);
  const sealed = ['v1', iv, cipher.getAuthTag(), data].map((p) => (typeof p === 'string' ? p : p.toString('base64'))).join(':');
  assert.equal(decrypt(sealed), 'clave vieja');
});
