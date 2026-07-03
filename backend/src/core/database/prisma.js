// src/core/database/prisma.js
const { PrismaClient } = require('@prisma/client');

// Inicializamos el cliente. En desarrollo muestra alertas y consultas; en producción solo errores críticos.
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

// Verificación activa del estado de la conexión al arrancar el backend
prisma.$connect()
  .then(() => {
    console.log('Prisma ORM: Conexión segura establecida con PostgreSQL de forma exitosa.');
  })
  .catch((err) => {
    console.error('Prisma ORM: Error crítico en la conexión de la base de datos:', err);
  });

module.exports = prisma;