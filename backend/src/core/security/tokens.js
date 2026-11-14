// Utilidades para emitir y validar tokens de sesion locales.

const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');

const DEV_SECRET = 'inventra-dev-secret-change-me';
const PLACEHOLDER_SECRETS = [DEV_SECRET, 'replace-me-with-a-64-byte-hex-secret'];
const MIN_SECRET_LENGTH = 32;

const assertJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production'
    && (!secret || secret.length < MIN_SECRET_LENGTH || PLACEHOLDER_SECRETS.includes(secret))) {
    throw new Error(`JWT_SECRET debe definirse en produccion con al menos ${MIN_SECRET_LENGTH} caracteres y sin valores de ejemplo`);
  }
};

const getJwtSecret = () => {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }

  if (['development', 'test'].includes(process.env.NODE_ENV)) {
    return DEV_SECRET;
  }

  throw new AppError('JWT_SECRET no esta configurado en el servidor', 500);
};

const signAccessToken = (user) => {
  const payload = {
    sub: user.id,
    companyId: user.companyId,
    role: user.role,
    tv: user.tokenVersion ?? 0,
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
  assertJwtSecret,
  signAccessToken,
  verifyAccessToken,
};
