// Respaldos de la base de datos desde la app: hacer, listar y restaurar, sin PowerShell.
// Se hacen con el botón, de forma automática cada semana/15 días/mes si se activa, antes de actualizar (instalador)
// y antes de restaurar. Del automático se guardan solo los últimos N; los demás nunca se borran solos.
// Solo en la caja principal instalada (IVYSTOCK_HOME): usa el pg_dump/pg_restore de su propio PostgreSQL
// y guarda los archivos en <IVYSTOCK_HOME>\backups.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { z } = require('zod');
const validate = require('../../core/validation/validate');
const AppError = require('../../core/errors/AppError');
const logger = require('../../core/logger');

const run = promisify(execFile);
const home = () => process.env.IVYSTOCK_HOME || null;
const backupsDir = () => path.join(home(), 'backups');
const pgTool = (exe) => path.join(home(), 'pgsql', 'bin', exe);

// Nombre de archivo seguro: nada de rutas ni "..".
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.dump$/;
// Prefijo del archivo según quién lo hizo. "antes-de-<versión>" lo hace el instalador al actualizar.
const PREFIX = { manual: 'respaldo', auto: 'automatico', restore: 'antes-de-restaurar', wipe: 'antes-de-borrar-empresa' };
const kindOf = (name) =>
  name.startsWith('automatico-') ? 'auto'
    : name.startsWith('antes-de-restaurar-') ? 'restore'
      : name.startsWith('antes-de-') ? 'update'
        : 'manual';
const TIMEOUT = 15 * 60 * 1000;

let busy = false;

const ensureInstalled = () => {
  if (!home() || !fs.existsSync(pgTool('pg_dump.exe'))) {
    throw new AppError('Los respaldos solo se pueden hacer desde la caja principal instalada.', 503, 'BACKUPS_UNAVAILABLE');
  }
};

// La conexión sale de DATABASE_URL; la clave va por variable de entorno, no en la línea de comandos.
const connection = () => {
  const url = new URL(process.env.DATABASE_URL);
  return {
    args: ['-h', url.hostname, '-p', url.port || '5432', '-U', decodeURIComponent(url.username), '-d', url.pathname.slice(1)],
    env: { ...process.env, PGPASSWORD: decodeURIComponent(url.password) },
  };
};

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

const info = (name) => {
  const stat = fs.statSync(path.join(backupsDir(), name));
  return { name, size: stat.size, createdAt: stat.mtime.toISOString(), kind: kindOf(name) };
};

const list = () => {
  ensureInstalled();
  if (!fs.existsSync(backupsDir())) return [];
  return fs.readdirSync(backupsDir())
    .filter((name) => NAME.test(name))
    .map(info)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

// Se escribe primero un .part y luego se renombra: un respaldo a medias nunca aparece en la lista.
const dump = async (kind) => {
  fs.mkdirSync(backupsDir(), { recursive: true });
  const name = `${PREFIX[kind]}-${stamp()}.dump`;
  const file = path.join(backupsDir(), name);
  const { args, env } = connection();
  try {
    await run(pgTool('pg_dump.exe'), [...args, '-F', 'c', '-f', `${file}.part`], { env, timeout: TIMEOUT, windowsHide: true });
    fs.renameSync(`${file}.part`, file);
  } catch (err) {
    fs.rmSync(`${file}.part`, { force: true });
    logger.error({ err }, 'No se pudo hacer el respaldo');
    throw new AppError('No se pudo hacer el respaldo. Revisa que la base de datos esté funcionando.', 500);
  }
  return info(name);
};

const exclusive = async (work) => {
  if (busy) throw new AppError('Ya hay un respaldo o una restauración en curso. Espera a que termine.', 409);
  busy = true;
  try {
    return await work();
  } finally {
    busy = false;
  }
};

const create = () => {
  ensureInstalled();
  return exclusive(() => dump('manual'));
};

// Aplica las migraciones del servidor actual: un respaldo de una versión anterior queda al día.
const migrate = async () => {
  const root = path.resolve(__dirname, '..', '..', '..');
  let cli;
  try {
    cli = require.resolve('prisma/build/index.js', { paths: [root] });
  } catch {
    return; // Sin el CLI de Prisma (no debería pasar en la instalación) no hay nada que aplicar.
  }
  await run(process.execPath, [cli, 'migrate', 'deploy'], { cwd: root, env: process.env, timeout: TIMEOUT, windowsHide: true });
};

const pgRestore = async (file) => {
  const { args, env } = connection();
  // Una sola transacción: si algo falla, la base queda exactamente como estaba.
  await run(pgTool('pg_restore.exe'), [...args, '--clean', '--if-exists', '--single-transaction', '--no-owner', '--no-acl', file], {
    env,
    timeout: TIMEOUT,
    windowsHide: true,
  });
};

const restore = (name) => {
  ensureInstalled();
  if (!NAME.test(String(name)) || !fs.existsSync(path.join(backupsDir(), name))) {
    throw new AppError('Ese respaldo no existe.', 404);
  }
  return exclusive(async () => {
    // Antes de reemplazar nada se guarda el estado actual, para poder volver a él.
    const safety = await dump('restore');
    const prisma = require('../../core/database/prisma');
    await prisma.$disconnect();
    try {
      await pgRestore(path.join(backupsDir(), name));
      await migrate();
    } catch (err) {
      logger.error({ err, name }, 'Falló la restauración; se vuelve al estado anterior');
      try {
        await pgRestore(path.join(backupsDir(), safety.name));
        await migrate();
      } catch (rollbackErr) {
        logger.fatal({ err: rollbackErr }, 'No se pudo volver al estado anterior');
        throw new AppError(`La restauración falló y no se pudo volver atrás solo. Restaura el respaldo ${safety.name}.`, 500);
      }
      throw new AppError('No se pudo restaurar ese respaldo. Los datos quedaron como estaban.', 500);
    }
    logger.warn({ name, safety: safety.name }, 'Base de datos restaurada desde un respaldo');
    return { restored: info(name), safety };
  });
};

// ---------- Respaldo automático ----------
// Se guarda junto a los respaldos: así no hace falta tocar la base de datos para configurarlo.
const EVERY_DAYS = { off: 0, week: 7, fortnight: 15, month: 30 };
const DEFAULT_SETTINGS = { every: 'off', keep: 4 };
const settingsSchema = z.object({ every: z.enum(['off', 'week', 'fortnight', 'month']), keep: z.number().int().min(1).max(30) });
const settingsFile = () => path.join(backupsDir(), 'automatico.json');

const getSettings = () => {
  ensureInstalled();
  try {
    return { ...DEFAULT_SETTINGS, ...settingsSchema.partial().parse(JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
};

const pruneAuto = (keep) => {
  for (const old of list().filter((b) => b.kind === 'auto').slice(keep)) {
    fs.rmSync(path.join(backupsDir(), old.name), { force: true });
  }
};

const saveSettings = (data) => {
  ensureInstalled();
  const settings = validate(settingsSchema, data);
  fs.mkdirSync(backupsDir(), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  pruneAuto(settings.keep);
  return settings;
};

// Hace el respaldo automático si ya pasaron los días elegidos desde el último.
const autoTick = async () => {
  const { every, keep } = getSettings();
  const days = EVERY_DAYS[every];
  if (!days || busy) return;
  const last = list().find((b) => b.kind === 'auto');
  if (last && Date.now() - new Date(last.createdAt).getTime() < days * 24 * 60 * 60 * 1000) return;
  await exclusive(() => dump('auto'));
  pruneAuto(keep);
};

// El servidor de la caja principal revisa al arrancar y cada 3 horas si ya toca.
const startAuto = () => {
  if (!home() || !fs.existsSync(pgTool('pg_dump.exe'))) return () => {};
  const tick = () => autoTick().catch((err) => logger.error({ err }, 'Falló el respaldo automático'));
  const first = setTimeout(tick, 2 * 60 * 1000);
  const timer = setInterval(tick, 3 * 60 * 60 * 1000);
  first.unref();
  timer.unref();
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
};

// Resumen para el aviso al iniciar sesión: la opción elegida y el último respaldo de cualquier tipo.
const status = () => ({ every: getSettings().every, lastAt: list()[0]?.createdAt ?? null });

// Respaldo de seguridad antes de borrar la empresa (configuración inicial). Nunca se borra solo.
const beforeWipe = () => {
  ensureInstalled();
  return exclusive(() => dump('wipe'));
};

module.exports = { list, create, restore, beforeWipe, getSettings, saveSettings, status, startAuto, kindOf, NAME };
