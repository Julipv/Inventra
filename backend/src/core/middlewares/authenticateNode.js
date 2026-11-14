// Middleware de autenticacion para nodos secundarios (cajas) que llaman a la API
// sin sesion de usuario, usando el header X-Node-Token.

const networkService = require('../../modules/network/network.service');
const { requireAuth, requireRoles } = require('./authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

// Acepta autenticacion por token de nodo (cajas sin sesion) o, como respaldo, la sesion
// habitual de un administrador/supervisor (uso manual desde el panel).
const authenticateNodeOrUser = async (req, res, next) => {
  const token = req.headers['x-node-token'];

  if (!token) {
    return requireAuth(req, res, (error) => (error ? next(error) : requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR)(req, res, next)));
  }

  try {
    req.node = await networkService.authenticateNode(String(token));
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = { authenticateNodeOrUser };
