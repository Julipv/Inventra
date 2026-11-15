const AppError = require('../../core/errors/AppError');
const prisma = require('../../core/database/prisma');
const { ROLES } = require('../../shared/constants/roles.constants');

const REVOKE_SESSIONS = { tokenVersion: { increment: 1 } };

const findUserByUsername = (username) => prisma.user.findUnique({ where: { username } });

// Correo y usuario son únicos en toda la instalación; avisa antes de chocar con el índice.
const assertCredentialsFree = async ({ email, username }, exceptUserId = null, client = prisma) => {
  const taken = await client.user.findFirst({
    where: { OR: [email ? { email } : null, username ? { username } : null].filter(Boolean), NOT: exceptUserId ? { id: exceptUserId } : undefined },
    select: { email: true, username: true },
  });
  if (!taken) return;
  throw taken.username === username
    ? new AppError('Ese usuario ya existe, elige otro', 409, 'USERNAME_TAKEN')
    : new AppError('El correo electrónico ya se encuentra registrado', 409);
};

const findUserById = async (id) => {
  return prisma.user.findUnique({ where: { id } });
};

const createUser = async ({ companyId, name, username, email, passwordHash, role }) => {
  // Nunca se devuelve passwordHash para no exponer credenciales en respuestas HTTP.
  return prisma.user.create({
    data: {
      companyId,
      name,
      username,
      email,
      passwordHash,
      role: role || ROLES.WORKER
    },
    select: {
      id: true,
      name: true,
      username: true,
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
  username: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
};

module.exports = {
  REVOKE_SESSIONS,
  findUserById,
  findUserByUsername,
  assertCredentialsFree,
  createUser,
  listUsersByCompany,
  findUserByIdAndCompany,
  updateUser,
  countActiveAdmins,
};
