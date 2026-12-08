require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const prisma = require('../../src/core/database/prisma');
const mail = require('../../src/modules/mail/mail.service');
const resetAdmin = require('../../src/cli/reset-admin');
const { localOnly, startRecovery, finishRecovery } = require('../../src/modules/auth/setup-recovery').internals;

test('solo acepta pedidos desde la propia caja principal', () => {
  const call = (ip) => {
    let got;
    localOnly({ socket: { remoteAddress: ip } }, {}, (err) => (got = err));
    return got;
  };
  assert.equal(call('127.0.0.1'), undefined);
  assert.equal(call('::1'), undefined);
  assert.equal(call('192.168.1.20').statusCode, 403);
});

test('sin correo configurado: el código queda en secrets y cambia la contraseña', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ivy-'));
  fs.mkdirSync(path.join(home, 'secrets'));
  process.env.IVYSTOCK_HOME = home;
  t.after(() => delete process.env.IVYSTOCK_HOME);
  // Los modelos de Prisma son getters del cliente: se reemplazan por objetos simples durante la prueba.
  for (const [model, fake] of Object.entries({
    company: { findFirst: async () => ({ id: 'c1', name: 'Tienda' }) },
    user: {
      findFirst: async ({ where }) => (where.email === 'a@b.co' ? { id: 'u1', email: 'a@b.co', username: 'admin' } : null),
      findUnique: async () => ({ username: 'admin' }),
    },
  })) {
    Object.defineProperty(prisma, model, { value: fake, configurable: true, writable: true });
    t.after(() => delete prisma[model]);
  }
  t.mock.method(mail, 'getStatus', async () => ({ enabled: false }));
  const reset = t.mock.method(resetAdmin, 'resetAdminPassword', async (u) => u);

  await assert.rejects(startRecovery({ email: 'otro@b.co' }), { statusCode: 404 });
  assert.deepEqual(await startRecovery({ email: 'A@B.co' }), { via: 'file' });
  const file = path.join(home, 'secrets', 'codigo-recuperacion.txt');
  const code = fs.readFileSync(file, 'utf8');
  assert.match(code, /^\d{6}$/);

  const wrong = code === '000000' ? '111111' : '000000';
  await assert.rejects(finishRecovery({ code: wrong, password: 'nueva1234' }), { statusCode: 400 });
  assert.deepEqual(await finishRecovery({ code, password: 'nueva1234' }), { username: 'admin' });
  assert.deepEqual(reset.mock.calls[0].arguments, ['admin', 'nueva1234']);
  assert.equal(fs.existsSync(file), false);
  await assert.rejects(finishRecovery({ code, password: 'nueva1234' }), { statusCode: 410 });
});
