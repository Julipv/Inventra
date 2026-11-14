class AppError extends Error {
  constructor(message, statusCode, code = null) {
    super(message);
    this.statusCode = statusCode;
    // Codigo maquina-legible opcional (ej. 'INSUFFICIENT_STOCK') para que otras capas
    // puedan clasificar el error sin parsear el mensaje.
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;