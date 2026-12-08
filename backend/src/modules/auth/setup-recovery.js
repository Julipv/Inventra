// Configuración inicial cuando ya hay una empresa (reinstalación sin borrar datos):
// recuperar el acceso del administrador con su correo o empezar de cero borrando la anterior.
// Solo desde la propia caja principal (127.0.0.1): nunca por la red local.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { z } = require('zod');
const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { passwordField } = require('../../core/validation/fields');
const { ROLES } = require('../../shared/constants/roles.constants');
const resetAdmin = require('../../cli/reset-admin');
const backups = require('../backups/backups.service');
const mail = require('../mail/mail.service');

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const CODE_TTL = 15 * 60 * 1000;
const MAX_TRIES = 5;
const WIPE_WORD = 'BORRAR';

// Código en curso (uno a la vez; el servidor es de una sola caja principal).
let pending = null;

// Si no hay correo configurado, el código queda en la carpeta protegida de la caja principal:
// la app lo lee pidiendo permiso de administrador de Windows.
const codeFile = () => (process.env.IVYSTOCK_HOME ? path.join(process.env.IVYSTOCK_HOME, 'secrets', 'codigo-recuperacion.txt') : null);

const localOnly = (req, res, next) =>
  LOOPBACK.has(req.socket.remoteAddress) ? next() : next(new AppError('Solo se puede hacer desde la caja principal', 403, 'LOCAL_ONLY'));

const company = () => prisma.company.findFirst({ select: { id: true, name: true } });

const existing = async () => {
  const c = await company();
  if (!c) return { exists: false };
  return { exists: true, companyName: c.name, canEmail: Boolean((await mail.getStatus(c.id))?.enabled) };
};

const startRecovery = async (body) => {
  const { email } = validate(z.object({ email: z.string().trim().toLowerCase().email() }), body);
  const c = await company();
  const user = c && (await prisma.user.findFirst({ where: { email, role: ROLES.ADMIN, companyId: c.id } }));
  if (!user) throw new AppError('Ese correo no es el de ningún administrador de esta empresa', 404, 'ADMIN_NOT_FOUND');

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  pending = { userId: user.id, hash: crypto.createHash('sha256').update(code).digest('hex'), expires: Date.now() + CODE_TTL, tries: 0 };

  if ((await mail.getStatus(c.id))?.enabled) {
    await mail.deliver(c.id, {
      to: user.email,
      subject: `Código para recuperar tu acceso a Ivystock: ${code}`,
      text: `Tu usuario es: ${user.username}\nTu código de recuperación es: ${code}\nVence en 15 minutos. Si no lo pediste, ignora este correo.`,
    });
    return { via: 'email' };
  }
  const file = codeFile();
  if (!file) throw new AppError('Sin correo configurado no se puede recuperar en este equipo', 409, 'RECOVERY_UNAVAILABLE');
  fs.writeFileSync(file, code);
  return { via: 'file' };
};

const finishRecovery = async (body) => {
  const { code, password } = validate(z.object({ code: z.string().trim().regex(/^\d{6}$/, 'El código tiene 6 números'), password: passwordField }), body);
  if (!pending || Date.now() > pending.expires) throw new AppError('El código venció. Pide uno nuevo.', 410, 'CODE_EXPIRED');
  const hash = crypto.createHash('sha256').update(code).digest();
  if (!crypto.timingSafeEqual(hash, Buffer.from(pending.hash, 'hex'))) {
    if (++pending.tries >= MAX_TRIES) pending = null;
    throw new AppError('El código no es correcto', 400, 'CODE_INVALID');
  }
  const { userId } = pending;
  pending = null;
  fs.rmSync(codeFile() ?? '', { force: true });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
  return { username: await resetAdmin.resetAdminPassword(user.username, password) };
};

// Respaldo de seguridad y luego se vacían todas las tablas (el esquema y las migraciones quedan).
const wipe = async (body) => {
  const { confirm } = validate(z.object({ confirm: z.literal(WIPE_WORD, { message: `Escribe ${WIPE_WORD} para confirmar` }) }), body);
  void confirm;
  const safety = await backups.beforeWipe();
  const tables = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"public"."${t.tablename.replace(/"/g, '""')}"`).join(', ')} RESTART IDENTITY CASCADE`);
  }
  pending = null;
  return { safety: safety.name };
};

const handle = (fn) => async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await fn(req.body) });
  } catch (error) {
    next(error);
  }
};

const router = express.Router();
router.use(localOnly);
router.get('/existing', handle(existing));
router.post('/recover/start', handle(startRecovery));
router.post('/recover/finish', handle(finishRecovery));
router.post('/reset', handle(wipe));

module.exports = router;
module.exports.internals = { localOnly, startRecovery, finishRecovery };
