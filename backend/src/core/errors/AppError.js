// src/core/errors/AppError.js

class AppError extends Error {
  constructor(message, statusCode, code = null) {
    super(message);
    this.statusCode = statusCode;
    // Codigo maquina-legible opcional (ej. 'INSUFFICIENT_STOCK') para que otras capas
    // puedan clasificar el error sin parsear el mensaje.
    this.code = code;
    // Identifica que es un error operacional de nuestra app, no un fallo de sintaxis de Node
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;