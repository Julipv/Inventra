// src/modules/users/users.repository.js

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const findUserByEmail = async (email) => {
  return await prisma.user.findUnique({
    where: { email }
  });
};

const createUser = async ({ companyId, name, email, passwordHash, role }) => {
  return await prisma.user.create({
    data: {
      companyId,
      name,
      email,
      passwordHash,
      role: role || 'WORKER'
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

module.exports = {
  findUserByEmail,
  createUser
};