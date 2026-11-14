// Middleware de autenticacion para nodos secundarios (cajas) que llaman a la API
// sin sesion de usuario, usando el header X-Node-Token.

const AppError = require('../errors/AppError');
const networkService = require('../../modules/network/network.service');
const { requireAuth, requireRoles } = require('./authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

const authenticateNodeToken = async (req, res, next) => {
  const token = req.headers['x-node-token'];

  if (!token) {
    return next(new AppError('Token de nodo requerido', 401));
  }

  try {
    req.node = await networkService.authenticateNode(String(token));
    return next();
  } catch (error) {
    return next(error);
  }
};

// Acepta autenticacion por token de nodo (cajas sin sesion) o, como respaldo, la sesion
// habitual de un administrador/supervisor (uso manual desde el panel).
const authenticateNodeOrUser = (req, res, next) => {
  if (req.headers['x-node-token']) {
    return authenticateNodeToken(req, res, next);
  }

  return requireAuth(req, res, (error) => (error ? next(error) : requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR)(req, res, next)));
};

module.exports = { authenticateNodeToken, authenticateNodeOrUser };
