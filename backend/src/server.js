// src/server.js
// Punto de entrada del backend. Carga variables de entorno e inicia el servidor HTTP.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { assertJwtSecret } = require('./core/security/tokens');

assertJwtSecret();

const app = require('./app');
const prisma = require('./core/database/prisma');
const logger = require('./core/logger');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, () => {
  logger.info({ port: PORT, host: HOST }, `INVENTRA API escuchando en http://${HOST}:${PORT}`);
});

const shutdown = async (signal) => {
  logger.info({ signal }, `Senal ${signal} recibida. Cerrando servidor de Inventra...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forzando salida por timeout');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'uncaughtException');
  shutdown('uncaughtException');
});
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'unhandledRejection');
});
