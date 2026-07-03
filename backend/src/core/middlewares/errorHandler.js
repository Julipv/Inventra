// src/core/middlewares/errorHandler.js

const AppError = require('../errors/AppError');

const handlePrismaError = (err) => {
  // P2002: Código de Prisma para violación de restricción única (ej. email duplicado)
  if (err.code === 'P2002') {
    const fields = err.meta ? err.meta.target : 'campos';
    return new AppError(`Valor duplicado en el sistema para: ${fields}`, 400);
  }

  // P2025: Código de Prisma para registro no encontrado
  if (err.code === 'P2025') {
    return new AppError('El registro solicitado no existe en la base de datos', 404);
  }

  // P2003: Violación de llave foránea (ej. asociar un producto a una empresa que no existe)
  if (err.code === 'P2003') {
    return new AppError('Error de relación en los datos. Verifique los identificadores enviados', 400);
  }

  return new AppError('Error en la operación de la base de datos', 500);
};

const globalErrorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || 500;

  // Detectar si el error fue lanzado por Prisma ORM
  if (err.constructor && err.constructor.name.startsWith('Prisma')) {
    error = handlePrismaError(err);
  }

  // En entorno de desarrollo nos interesa ver el stack trace completo para depurar
  if (process.env.NODE_ENV === 'development') {
    return res.status(error.statusCode).json({
      status: 'error',
      message: error.message,
      stack: err.stack,
      error: err
    });
  }

  // En producción protegemos el sistema y ocultamos detalles internos si no es operacional
  if (error.isOperational) {
    return res.status(error.statusCode).json({
      status: 'fail',
      message: error.message
    });
  }

  // Si no es un error controlado (ej. error de sintaxis en el código), enviamos un mensaje genérico
  console.error('ERROR CRÍTICO NO CONTROLADO:', err);
  return res.status(500).json({
    status: 'error',
    message: 'Algo salió muy mal en el servidor'
  });
};

module.exports = globalErrorHandler;