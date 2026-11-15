const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { assertJwtSecret } = require('./core/security/tokens');

assertJwtSecret();

const app = require('./app');
const prisma = require('./core/database/prisma');
const logger = require('./core/logger');
const { startBeacon } = require('./core/network/beacon');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, () => {
  logger.info({ port: PORT, host: HOST }, `INVENTRA API escuchando en http://${HOST}:${PORT}`);
});
const stopBeacon = startBeacon(PORT);

const shutdown = async (signal, exitCode = 0) => {
  logger.info({ signal }, `Señal ${signal} recibida. Cerrando servidor de Inventra...`);
  stopBeacon();
  server.close(async () => {
    await prisma.$disconnect();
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
