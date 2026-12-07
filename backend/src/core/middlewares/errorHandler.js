const AppError = require('../errors/AppError');
const logger = require('../logger');

const handlePrismaError = (err) => {
  if (err.code === 'P2002') {
    return new AppError('Ya existe un registro con esos datos (código duplicado)', 409, 'DUPLICATE');
  }

  if (err.code === 'P2025') {
    return new AppError('El registro solicitado no existe en la base de datos', 404);
  }

  if (err.code === 'P2003') {
    return new AppError('El registro está en uso por otros datos y no se puede eliminar', 409, 'IN_USE');
  }

  if (err.code === 'P2034') {
    return new AppError('Conflicto de concurrencia, intenta de nuevo', 409, 'TX_CONFLICT');
  }

  if (err.name === 'PrismaClientValidationError') {
    return new AppError('Datos inválidos en la petición', 400, 'VALIDATION_ERROR');
  }

  return new AppError('Error en la operación de la base de datos', 500);
};

const isJsonParseError = (err) =>
  err instanceof SyntaxError && 'body' in err && err.status === 400;

const globalErrorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || 500;

  if (err.constructor && err.constructor.name.startsWith('Prisma')) {
    error = handlePrismaError(err);
  } else if (isJsonParseError(err)) {
    error = new AppError('JSON inválido en el cuerpo de la petición', 400);
  }

  const context = {
    method: req.method,
    url: req.originalUrl,
    statusCode: error.statusCode,
    userId: req.user?.id,
    companyId: req.user?.companyId,
  };

  // Un 5xx con código propio es una falla esperada y explicable (p. ej. el servidor de correo no responde).
  if (error.isOperational && (error.statusCode < 500 || error.code)) {
    logger.warn({ ...context, err: { message: error.message, code: error.code } }, 'Petición fallida');
    return res.status(error.statusCode).json({
      status: error.statusCode >= 500 ? 'error' : 'fail',
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
    });
  }

  logger.error({ ...context, err: { message: err.message, stack: err.stack } }, 'Error no controlado');

  if (process.env.NODE_ENV === 'development') {
    return res.status(error.statusCode).json({
      status: 'error',
      message: error.message,
      stack: err.stack,
    });
  }

  return res.status(500).json({
    status: 'error',
    message: 'Algo salió muy mal en el servidor',
  });
};

module.exports = globalErrorHandler;
