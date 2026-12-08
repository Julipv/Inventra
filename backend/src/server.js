const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { assertJwtSecret } = require('./core/security/tokens');

assertJwtSecret();

const logger = require('./core/logger');
const { listenWithFallback, ensureDatabase } = require('./core/network/ports');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

let server;
let stopBeacon = () => {};
let stopBackups = () => {};
let prisma;

const start = async () => {
  // Primero la base de datos: si su puerto quedó ocupado, cambia DATABASE_URL antes de crear Prisma.
  await ensureDatabase();
  const app = require('./app');
  prisma = require('./core/database/prisma');
  const { startBeacon } = require('./core/network/beacon');
  const listening = await listenWithFallback(app, PORT, HOST);
  server = listening.server;
  logger.info({ port: listening.port, host: HOST }, `IVYSTOCK API escuchando en http://${HOST}:${listening.port}`);
  stopBeacon = startBeacon(listening.port);
  stopBackups = require('./modules/backups/backups.service').startAuto();
};

start().catch((err) => {
  logger.fatal({ err }, 'No se pudo iniciar el servidor de Ivystock');
  process.exit(1);
});

const shutdown = async (signal, exitCode = 0) => {
  logger.info({ signal }, `Señal ${signal} recibida. Cerrando servidor de Ivystock...`);
  stopBeacon();
  stopBackups();
  if (!server) process.exit(exitCode);
  server.close(async () => {
    await prisma?.$disconnect();
    process.exit(exitCode);
  });

  setTimeout(() => {
    logger.error('Forzando salida por timeout');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'uncaughtException');
  shutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'unhandledRejection');
});
