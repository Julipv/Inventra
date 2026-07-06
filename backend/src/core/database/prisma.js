// src/core/database/prisma.js
// Exporta una unica instancia de PrismaClient para evitar abrir conexiones repetidas.

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

// Verifica la conexion temprano y deja el error visible durante el arranque.
prisma.$connect()
  .then(() => {
    console.log('Prisma ORM: conexion establecida con PostgreSQL.');
  })
  .catch((err) => {
    console.error('Prisma ORM: error critico en la conexion de la base de datos:', err);
  });

module.exports = prisma;
