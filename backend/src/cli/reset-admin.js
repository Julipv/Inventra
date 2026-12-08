// Recupera el acceso de un administrador desde la propia caja principal, sin la app.
// Solo funciona con permisos de administrador de Windows: el .env del servidor está protegido.
//   node src/cli/reset-admin.js                 lista los administradores
//   IVYSTOCK_NEW_PASSWORD=... node src/cli/reset-admin.js <usuario>   cambia su contraseña
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const prisma = require('../core/database/prisma');
const { hashPassword } = require('../core/security/passwords');
const { passwordField } = require('../core/validation/fields');
const { ROLES } = require('../shared/constants/roles.constants');
const { REVOKE_SESSIONS } = require('../modules/users/users.repository');

const listAdmins = () =>
  prisma.user.findMany({ where: { role: ROLES.ADMIN }, select: { username: true, name: true, isActive: true }, orderBy: { username: 'asc' } });

// Cambia la contraseña, reactiva la cuenta y cierra sus sesiones abiertas.
const resetAdminPassword = async (username, password) => {
  const parsed = passwordField.safeParse(password);
  if (!parsed.success) throw new Error('La contraseña debe tener entre 8 y 72 caracteres');
  const user = await prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
  if (!user || user.role !== ROLES.ADMIN) throw new Error(`No existe un administrador con el usuario "${username}"`);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data), isActive: true, ...REVOKE_SESSIONS },
  });
  return user.username;
};

const main = async () => {
  const [username] = process.argv.slice(2);
  if (!username) {
    for (const a of await listAdmins()) console.log(`${a.username}\t${a.name}${a.isActive ? '' : '\t(desactivado)'}`);
    return;
  }
  console.log(`Contraseña cambiada para ${await resetAdminPassword(username, process.env.IVYSTOCK_NEW_PASSWORD ?? '')}`);
};

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { listAdmins, resetAdminPassword };
