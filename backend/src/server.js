// src/server.js
// Punto de entrada del backend. Carga variables de entorno e inicia el servidor HTTP.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const prisma = require('./core/database/prisma');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const server = app.listen(PORT, HOST, () => {
  console.log(`INVENTRA API escuchando en http://${HOST}:${PORT}`);
});

// Cierra conexiones de forma ordenada cuando el proceso recibe una senal de apagado.
const shutdown = async (signal) => {
  console.log(`Senal ${signal} recibida. Cerrando servidor de Inventra...`);

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
