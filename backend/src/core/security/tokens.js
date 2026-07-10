// Utilidades para emitir y validar tokens de sesion locales.

const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');

const getJwtSecret = () => {
  const configuredSecret = process.env.JWT_SECRET;

  if (configuredSecret) {
    return configuredSecret;
  }

  if (process.env.NODE_ENV !== 'production') {
    return 'inventra-dev-secret-change-me';
  }

  throw new AppError('JWT_SECRET no esta configurado en el servidor', 500);
};

const signAccessToken = (user) => {
  const payload = {
    sub: user.id,
    companyId: user.companyId,
    role: user.role,
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    issuer: 'inventra-local',
    audience: 'inventra-desktop',
  });
};

const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, getJwtSecret(), {
      issuer: 'inventra-local',
      audience: 'inventra-desktop',
    });
  } catch (error) {
    throw new AppError('Sesion invalida o expirada', 401);
  }
};

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
