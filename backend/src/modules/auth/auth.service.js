// src/modules/auth/auth.service.js
// Reglas de negocio para registro y autenticacion de usuarios.

const usersRepository = require('../users/users.repository');
const bcrypt = require('bcrypt');
const AppError = require('../../core/errors/AppError');
const prisma = require('../../core/database/prisma');
const { ALLOWED_ROLES, ROLES } = require('../../shared/constants/roles.constants');
const { signAccessToken } = require('../../core/security/tokens');

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;

const sanitizeUser = (user) => ({
  id: user.id,
  companyId: user.companyId,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

const setupInitialAdmin = async ({ company_name, admin_name, email, password }) => {
  if (!company_name || !admin_name || !email || !password) {
    throw new AppError('Empresa, nombre del administrador, correo y contraseña son obligatorios', 400);
  }

  if (company_name.trim().length < 2) {
    throw new AppError('El nombre de la empresa debe contener al menos 2 caracteres', 400);
  }

  if (admin_name.trim().length < 2) {
    throw new AppError('El nombre del administrador debe contener al menos 2 caracteres', 400);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError('La contraseña debe contener al menos 8 caracteres', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    // En una instalacion local, el setup solo debe ejecutarse una vez.
    const existingCompany = await tx.company.findFirst({
      select: { id: true },
    });

    if (existingCompany) {
      throw new AppError('La empresa inicial ya fue configurada en esta instalacion', 409);
    }

    const existingUser = await tx.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new AppError('El correo electrónico ya se encuentra registrado', 409);
    }

    const company = await tx.company.create({
      data: {
        name: company_name.trim(),
      },
    });

    const admin = await tx.user.create({
      data: {
        companyId: company.id,
        name: admin_name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: ROLES.ADMIN,
      },
      select: {
        id: true,
        companyId: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return {
      company,
      admin,
    };
  });
};

const register = async ({ company_id, name, email, password, role }) => {
  if (!company_id || !name || !email || !password) {
    throw new AppError('Todos los campos son obligatorios para el registro', 400);
  }

  if (name.trim().length < 2) {
    throw new AppError('El nombre del usuario debe contener al menos 2 caracteres', 400);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError('La contraseña debe contener al menos 8 caracteres', 400);
  }

  if (role && !ALLOWED_ROLES.includes(role)) {
    throw new AppError('El rol enviado no existe en Inventra', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Evita duplicados antes de llegar a la restriccion unica de la base de datos.
  const existingUser = await usersRepository.findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new AppError('El correo electrónico ya se encuentra registrado', 409);
  }

  // Guarda solo el hash de la contrasena; nunca el texto plano.
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  return usersRepository.createUser({
    companyId: company_id,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role
  });
};

const login = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError('Correo y contraseña son obligatorios', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.isActive) {
    throw new AppError('Credenciales invalidas', 401);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Credenciales invalidas', 401);
  }

  return {
    token: signAccessToken(user),
    user: sanitizeUser(user),
  };
};

module.exports = {
  setupInitialAdmin,
  register,
  login,
  sanitizeUser,
};
