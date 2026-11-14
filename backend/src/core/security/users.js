const AppError = require('../errors/AppError');

const findActiveUserWithRole = async (client, { companyId, userId, roles, forbiddenMessage }) => {
  const user = await client.user.findFirst({ where: { id: userId, companyId, isActive: true } });
  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404, 'INVALID_USER');
  }
  if (!roles.includes(user.role)) {
    throw new AppError(forbiddenMessage, 403, 'FORBIDDEN_ROLE');
  }
  return user;
};

module.exports = { findActiveUserWithRole };
