// Reglas de negocio para administracion de usuarios.

const bcrypt = require('bcrypt');
const usersRepository = require('./users.repository');
const AppError = require('../../core/errors/AppError');
const { ALLOWED_ROLES, ROLES } = require('../../shared/constants/roles.constants');

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;

const listUsers = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  return usersRepository.listUsersByCompany(companyId);
};

const updateUser = async ({ companyId, targetUserId, actorUserId, data }) => {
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
    if (!data.name || data.name.trim().length < 2) {
      throw new AppError('El nombre del usuario debe contener al menos 2 caracteres', 400);
    }
    updateData.name = data.name.trim();
  }

  if (data.email !== undefined) {
    if (!data.email) {
      throw new AppError('El correo electronico es obligatorio', 400);
    }

    const normalizedEmail = data.email.trim().toLowerCase();
    const userWithEmail = await usersRepository.findUserByEmail(normalizedEmail);
    if (userWithEmail && userWithEmail.id !== targetUserId) {
      throw new AppError('El correo electrónico ya se encuentra registrado', 409);
    }

    updateData.email = normalizedEmail;
  }

  if (data.role !== undefined) {
    if (!ALLOWED_ROLES.includes(data.role)) {
      throw new AppError('El rol enviado no existe en Inventra', 400);
    }

    if (targetUserId === actorUserId && data.role !== ROLES.ADMIN) {
      throw new AppError('No puedes quitarte tu propio rol de administrador', 400);
    }

    if (existingUser.role === ROLES.ADMIN && data.role !== ROLES.ADMIN) {
      await ensureAnotherActiveAdmin(companyId, targetUserId);
    }

    updateData.role = data.role;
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
    data: { isActive },
  });
};

const resetPassword = async ({ companyId, targetUserId, password }) => {
  if (!targetUserId) {
    throw new AppError('El identificador del usuario es obligatorio', 400);
  }

  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError('La contraseña debe contener al menos 8 caracteres', 400);
  }

  const existingUser = await usersRepository.findUserByIdAndCompany({
    id: targetUserId,
    companyId,
  });

  if (!existingUser) {
    throw new AppError('El usuario solicitado no existe en esta empresa', 404);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  return usersRepository.updateUser({
    id: targetUserId,
    companyId,
    data: { passwordHash },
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
