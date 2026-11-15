const prisma = require('../database/prisma');
const AppError = require('../errors/AppError');
const { verifyAccessToken } = require('../security/tokens');

const extractBearerToken = (authorizationHeader) => {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return token;
};

const requireAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
      throw new AppError('Autenticación requerida', 401);
    }

    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findFirst({
      where: {
        id: decoded.sub,
        companyId: decoded.companyId,
        isActive: true,
      },
      select: {
        id: true,
        companyId: true,
        name: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError('El usuario de la sesión no existe o está inactivo', 401);
    }

    if (decoded.tv !== user.tokenVersion) {
      throw new AppError('La sesión fue revocada', 401, 'SESSION_REVOKED');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Autenticación requerida', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('No tienes permisos para realizar esta acción', 403));
    }

    return next();
  };
};

module.exports = {
  requireAuth,
  requireRoles,
};
