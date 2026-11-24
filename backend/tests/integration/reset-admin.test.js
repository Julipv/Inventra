require('../helpers/env');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');

const prisma = require('../../src/core/database/prisma');
const { verifyPassword } = require('../../src/core/security/passwords');
const { resetAdminPassword } = require('../../src/cli/reset-admin');
const { createCompany, cleanupCompanies } = require('../helpers/fixtures');

after(async () => {
  await cleanupCompanies();
  await prisma.$disconnect();
});

test('recupera un administrador: nueva contraseña, reactivado y sesiones cerradas', async () => {
  const { admin } = await createCompany();
  await prisma.user.update({ where: { id: admin.id }, data: { isActive: false } });

  assert.equal(await resetAdminPassword(admin.username.toUpperCase(), 'nueva-clave-123'), admin.username);

  const updated = await prisma.user.findUnique({ where: { id: admin.id } });
  assert.ok(await verifyPassword('nueva-clave-123', updated.passwordHash));
  assert.equal(updated.isActive, true);
  assert.equal(updated.tokenVersion, admin.tokenVersion + 1);
});

test('no toca usuarios que no son administradores ni acepta contraseñas cortas', async () => {
  const { admin, cashier } = await createCompany();
  await assert.rejects(resetAdminPassword(cashier.username, 'nueva-clave-123'), /No existe un administrador/);
  await assert.rejects(resetAdminPassword(admin.username, 'corta'), /entre 8 y 72/);
});
