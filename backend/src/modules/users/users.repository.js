// src/modules/users/users.repository.js
// Consultas de usuarios. Se usan principalmente desde autenticacion.

const prisma = require('../../core/database/prisma');
const { ROLES } = require('../../shared/constants/roles.constants');

const REVOKE_SESSIONS = { tokenVersion: { increment: 1 } };

const findUserByEmail = async (email) => {
  // Busca por email porque el esquema garantiza que este campo es unico.
  return prisma.user.findUnique({
    where: { email }
  });
};

const findUserById = async (id) => {
  return prisma.user.findUnique({ where: { id } });
};

const changePassword = async ({ id, passwordHash }) => {
  return prisma.user.update({
    where: { id },
    data: { passwordHash, ...REVOKE_SESSIONS },
  });
};

const createUser = async ({ companyId, name, email, passwordHash, role }) => {
  // Nunca se devuelve passwordHash para no exponer credenciales en respuestas HTTP.
  return prisma.user.create({
    data: {
      companyId,
      name,
      email,
      passwordHash,
      role: role || ROLES.WORKER
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true
    }
  });
};

const listUsersByCompany = async (companyId) => {
  return prisma.user.findMany({
    where: { companyId },
    select: userSafeSelect,
    orderBy: { createdAt: 'desc' },
  });
};

const findUserByIdAndCompany = async ({ id, companyId }) => {
  return prisma.user.findFirst({
    where: {
      id,
      companyId,
    },
    select: userSafeSelect,
  });
};

const updateUser = async ({ id, companyId, data }) => {
  const { count } = await prisma.user.updateMany({
    where: { id, companyId },
    data,
  });

  if (count === 0) {
    return null;
  }

  return findUserByIdAndCompany({ id, companyId });
};

const countActiveAdmins = async ({ companyId, excludeUserId }) => {
  return prisma.user.count({
    where: {
      companyId,
      role: ROLES.ADMIN,
      isActive: true,
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
    },
  });
};

const userSafeSelect = {
  id: true,
  companyId: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

module.exports = {
  REVOKE_SESSIONS,
  findUserById,
  changePassword,
  findUserByEmail,
  createUser,
  listUsersByCompany,
  findUserByIdAndCompany,
  updateUser,
  countActiveAdmins,
};
