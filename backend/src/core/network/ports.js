// Puertos de la caja principal: si otro programa ocupa el puerto guardado, Inventra toma el
// siguiente libre y lo guarda, para no quedarse reintentando el mismo puerto ocupado.
const fs = require('fs');
const net = require('net');
const path = require('path');
const { execFile } = require('child_process');
const logger = require('../logger');

const RESERVED = require('./reserved-ports.json');

const SEARCH_RANGE = 100;
const DEFAULTS = RESERVED.defaults;
const APP_ENV = path.resolve(__dirname, '../../../.env');

// Solo existe en la caja instalada (lo escribe provision-master.ps1); en desarrollo no se toca nada.
const home = () => process.env.INVENTRA_HOME || null;
const files = (dir) => ({
  serverEnv: path.join(dir, 'secrets', 'server.env'),
  pgConf: path.join(dir, 'db', 'postgresql.conf'),
  master: path.join(dir, 'master.json'),
});

// Cambia (o agrega) KEY=valor en el texto de un .env sin tocar las demás líneas.
const setEnvValue = (text, key, value) => {
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, 'm');
  return re.test(text) ? text.replace(re, line) : `${text.replace(/\s*$/, '')}\r\n${line}\r\n`;
};

const setUrlPort = (url, port) => url.replace(/@([^:/@]+):\d+\//, `@$1:${port}/`);

// Último "port = N" del postgresql.conf (el script de instalación lo agrega al final).
const confPort = (text) => {
  const all = [...text.matchAll(/^port = (\d+)/gm)];
  return all.length ? Number(all[all.length - 1][1]) : null;
};

const portFree = (port, host) =>
  new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, host, () => probe.close(() => resolve(true)));
  });

// ¿Alguien responde en ese puerto local? (otro PostgreSQL, Docker...)
const portAnswers = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.setTimeout(300);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
    socket.once('error', () => resolve(false));
  });

// Rangos que Windows reserva (Hyper-V, WSL, Docker): no se pueden usar aunque parezcan libres.
const parseExcludedRanges = (text) =>
  [...String(text).matchAll(/^\s*(\d+)\s+(\d+)/gm)].map(([, from, to]) => ({ from: Number(from), to: Number(to) }));

const excludedRanges = () =>
  process.platform !== 'win32'
    ? Promise.resolve([])
    : new Promise((resolve) =>
        execFile('netsh', ['int', 'ipv4', 'show', 'excludedportrange', 'protocol=tcp'], { windowsHide: true }, (_e, out) =>
          resolve(parseExcludedRanges(out)),
        ),
      );

// Programa (o reserva) dueño del puerto, si está en la lista de puertos que Inventra nunca toma.
const reservedBy = (port, excluded = []) =>
  RESERVED.reserved.find((r) => port >= r.from && port <= r.to)?.use ??
  (excluded.some((r) => port >= r.from && port <= r.to) ? 'Reservado por Windows' : null);

// Dónde empezar a buscar: el puerto por defecto de Inventra, o el siguiente al actual si ya está por encima.
const searchStart = (current, kind) => (current >= DEFAULTS[kind] ? current + 1 : DEFAULTS[kind]);

const nextFreePort = async (from, host = '127.0.0.1', excluded = null) => {
  const skip = excluded ?? (await excludedRanges());
  for (let port = from; port < Math.min(from + SEARCH_RANGE, 65536); port++) {
    if (reservedBy(port, skip)) continue;
    if (!(await portAnswers(port)) && (await portFree(port, host))) return port;
  }
  throw new Error(`No hay puertos libres desde ${from}`);
};

const updateFile = (file, change) => {
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8')));
};

// Solo dentro de la instalación: nunca se reescribe el .env de una copia de desarrollo.
const updateEnvFiles = (key, value) => {
  const dir = home();
  if (!dir) return;
  const targets = [files(dir).serverEnv];
  if (path.resolve(APP_ENV).toLowerCase().startsWith(path.resolve(dir).toLowerCase() + path.sep)) targets.push(APP_ENV);
  for (const file of targets) updateFile(file, (text) => setEnvValue(text, key, value));
};

// master.json lo lee la app de escritorio para saber a qué puerto conectarse y avisar del cambio.
const updateMaster = (fields) => {
  const dir = home();
  if (!dir) return;
  updateFile(files(dir).master, (text) =>
    JSON.stringify({ ...JSON.parse(text.replace(/^\uFEFF/, '')), ...fields }, null, 2),
  );
};

const listenOn = (app, port, host) =>
  new Promise((resolve, reject) => {
    const server = app.listen(port, host);
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });

// Escucha en el puerto guardado; si está ocupado, en el siguiente libre, y guarda el nuevo.
const listenWithFallback = async (app, port, host) => {
  try {
    return { server: await listenOn(app, port, host), port };
  } catch (err) {
    if (err.code !== 'EADDRINUSE') throw err;
  }
  const moved = await nextFreePort(searchStart(port, 'api'), host);
  const server = await listenOn(app, moved, host);
  logger.warn({ from: port, to: moved }, `El puerto ${port} está ocupado por otro programa: Inventra usa ahora el ${moved}`);
  try {
    updateEnvFiles('PORT', moved);
    updateMaster({ apiPort: moved, apiPortMovedFrom: port, apiPortMovedAt: new Date().toISOString() });
  } catch (err) {
    logger.error({ err }, 'No se pudo guardar el puerto nuevo del servidor');
  }
  return { server, port: moved };
};

const sc = (...args) =>
  new Promise((resolve) => execFile('sc.exe', args, { windowsHide: true }, (_err, stdout) => resolve(String(stdout))));
const dbState = async () => (/STATE\s*:\s*\d+\s+(\w+)/.exec(await sc('query', 'InventraDB')) || [])[1] || null;

const waitForDb = async (seconds) => {
  for (let i = 0; i < seconds; i++) {
    const state = await dbState();
    if (state !== 'START_PENDING') return state; // null: no hay servicio InventraDB (prueba sin servicios)
    await new Promise((r) => setTimeout(r, 1000));
  }
  return dbState();
};

// Antes de abrir la base de datos: si el servicio InventraDB no arrancó porque otro programa
// ocupa su puerto, se mueve al siguiente libre (postgresql.conf, DATABASE_URL, master.json) y se arranca.
const ensureDatabase = async () => {
  const dir = home();
  if (process.platform !== 'win32' || !dir || !fs.existsSync(files(dir).pgConf)) return;
  const state = await waitForDb(30);
  if (!state || state === 'RUNNING') return;
  const port = confPort(fs.readFileSync(files(dir).pgConf, 'utf8'));
  if (port && ((await portAnswers(port)) || !(await portFree(port, '127.0.0.1')))) {
    const moved = await nextFreePort(searchStart(port, 'db'));
    fs.appendFileSync(files(dir).pgConf, `\nport = ${moved}\n`);
    process.env.DATABASE_URL = setUrlPort(process.env.DATABASE_URL || '', moved);
    updateEnvFiles('DATABASE_URL', `"${process.env.DATABASE_URL}"`);
    updateMaster({ pgPort: moved, pgPortMovedFrom: port, pgPortMovedAt: new Date().toISOString() });
    logger.warn({ from: port, to: moved }, `El puerto ${port} de la base de datos está ocupado: Inventra usa ahora el ${moved}`);
  }
  await sc('start', 'InventraDB');
  if ((await waitForDb(30)) !== 'RUNNING') logger.error('La base de datos de Inventra no arrancó: revisa C:\\ProgramData\\Inventra\\logs');
};

module.exports = {
  listenWithFallback,
  ensureDatabase,
  nextFreePort,
  reservedBy,
  searchStart,
  parseExcludedRanges,
  setEnvValue,
  setUrlPort,
  confPort,
  portFree,
};
