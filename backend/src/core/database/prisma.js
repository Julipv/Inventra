// src/core/database/prisma.js
// Exporta una unica instancia de PrismaClient y conecta el logger central.

const { PrismaClient } = require('@prisma/client');
const logger = require('../logger');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development'
    ? [
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ]
    : [
        { emit: 'event', level: 'error' },
      ],
});

prisma.$on('warn', (event) => logger.warn({ prisma: event }, 'Prisma warning'));
prisma.$on('error', (event) => logger.error({ prisma: event }, 'Prisma error'));

prisma.$connect()
  .then(() => logger.info('Prisma ORM: conexion establecida con PostgreSQL.'))
  .catch((err) => logger.error({ err }, 'Prisma ORM: error critico en la conexion de la base de datos'));

module.exports = prisma;
