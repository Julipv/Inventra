const { Prisma } = require('@prisma/client');
const prisma = require('./prisma');
const AppError = require('../errors/AppError');

const isSerializationFailure = (error) =>
  error?.code === 'P2034' || String(error?.message).includes('40001');

const runSerializable = async (fn, { retries = 3 } = {}) => {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (!isSerializationFailure(error)) throw error;
    }
  }
  throw new AppError('Conflicto de concurrencia, intenta de nuevo', 409, 'TX_CONFLICT');
};

module.exports = { runSerializable };
