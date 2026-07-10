// Middleware de autenticacion para nodos secundarios (cajas) que llaman a la API
// sin sesion de usuario, usando el header X-Node-Token.

const AppError = require('../errors/AppError');
const networkService = require('../../modules/network/network.service');
const { requireAuth, requireRoles } = require('./authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

const extractNodeToken = (headers) => {
  const token = headers['x-node-token'];
  return token ? String(token) : null;
};

const authenticateNodeToken = async (req, res, next) => {
  try {
    const token = extractNodeToken(req.headers);

    if (!token) {
      throw new AppError('Token de nodo requerido', 401);
    }

    req.node = await networkService.authenticateNode(token);
    next();
  } catch (error) {
    next(error);
  }
};

// Acepta autenticacion por token de nodo (cajas sin sesion) o, como respaldo, la sesion
// habitual de un administrador/supervisor (uso manual desde el panel).
const authenticateNodeOrUser = async (req, res, next) => {
  const token = extractNodeToken(req.headers);

  if (token) {
    return authenticateNodeToken(req, res, next);
  }

  return requireAuth(req, res, (error) => {
    if (error) {
      return next(error);
    }

    return requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR)(req, res, next);
  });
};

module.exports = {
  authenticateNodeToken,
  authenticateNodeOrUser,
};
