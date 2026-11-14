// Reglas de negocio para administracion de usuarios.

const usersRepository = require('./users.repository');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const { hashPassword } = require('../../core/security/passwords');
const { ROLES } = require('../../shared/constants/roles.constants');
const { updateUserSchema, resetPasswordSchema } = require('./users.validators');

const listUsers = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  return usersRepository.listUsersByCompany(companyId);
};

const updateUser = async ({ companyId, targetUserId, actorUserId, body }) => {
  const data = validate(updateUserSchema, body);

  if (!targetUserId) {
    throw new AppError('El identificador del usuario es obligatorio', 400);
  }

  const existingUser = await usersRepository.findUserByIdAndCompany({
    id: targetUserId,
    companyId,
  });

  if (!existingUser) {
    throw new AppError('El usuario solicitado no existe en esta empresa', 404);
  }

  const updateData = {};

  if (data.name !== undefined) {
    updateData.name = data.name;
  }

  if (data.email !== undefined) {
    const userWithEmail = await usersRepository.findUserByEmail(data.email);
    if (userWithEmail && userWithEmail.id !== targetUserId) {
      throw new AppError('El correo electrónico ya se encuentra registrado', 409);
    }

    updateData.email = data.email;
  }

  if (data.role !== undefined) {
    if (targetUserId === actorUserId && data.role !== ROLES.ADMIN) {
      throw new AppError('No puedes quitarte tu propio rol de administrador', 400);
    }

    if (existingUser.role === ROLES.ADMIN && data.role !== ROLES.ADMIN) {
      await ensureAnotherActiveAdmin(companyId, targetUserId);
    }

    updateData.role = data.role;
    if (data.role !== existingUser.role) {
      Object.assign(updateData, usersRepository.REVOKE_SESSIONS);
    }
  }

  if (Object.keys(updateData).length === 0) {
    throw new AppError('No hay datos validos para actualizar', 400);
  }

  return usersRepository.updateUser({
    id: targetUserId,
    companyId,
    data: updateData,
  });
};

const setUserActiveStatus = async ({ companyId, targetUserId, actorUserId, isActive }) => {
  if (!targetUserId) {
    throw new AppError('El identificador del usuario es obligatorio', 400);
  }

  const existingUser = await usersRepository.findUserByIdAndCompany({
    id: targetUserId,
    companyId,
  });

  if (!existingUser) {
    throw new AppError('El usuario solicitado no existe en esta empresa', 404);
  }

  if (!isActive) {
    if (targetUserId === actorUserId) {
      throw new AppError('No puedes desactivar tu propio usuario administrador', 400);
    }

    if (existingUser.role === ROLES.ADMIN) {
      await ensureAnotherActiveAdmin(companyId, targetUserId);
    }
  }

  return usersRepository.updateUser({
    id: targetUserId,
    companyId,
    data: isActive ? { isActive } : { isActive, ...usersRepository.REVOKE_SESSIONS },
  });
};

const resetPassword = async ({ companyId, targetUserId, body }) => {
  const { password } = validate(resetPasswordSchema, body);

  if (!targetUserId) {
    throw new AppError('El identificador del usuario es obligatorio', 400);
  }

  const existingUser = await usersRepository.findUserByIdAndCompany({
    id: targetUserId,
    companyId,
  });

  if (!existingUser) {
    throw new AppError('El usuario solicitado no existe en esta empresa', 404);
  }

  return usersRepository.updateUser({
    id: targetUserId,
    companyId,
    data: { passwordHash: await hashPassword(password), ...usersRepository.REVOKE_SESSIONS },
  });
};

const ensureAnotherActiveAdmin = async (companyId, targetUserId) => {
  const remainingAdmins = await usersRepository.countActiveAdmins({
    companyId,
    excludeUserId: targetUserId,
  });

  if (remainingAdmins < 1) {
    throw new AppError('La empresa debe conservar al menos un administrador activo', 400);
  }
};

module.exports = {
  listUsers,
  updateUser,
  setUserActiveStatus,
  resetPassword,
};
