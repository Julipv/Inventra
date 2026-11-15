const usersRepository = require('../users/users.repository');
const AppError = require('../../core/errors/AppError');
const prisma = require('../../core/database/prisma');
const validate = require('../../core/validation/validate');
const { ROLES } = require('../../shared/constants/roles.constants');
const { LEGAL_VERSION } = require('../../shared/constants/legal.constants');
const { signAccessToken } = require('../../core/security/tokens');
const { hashPassword, verifyPassword } = require('../../core/security/passwords');
const { setupSchema, registerSchema, loginSchema, changePasswordSchema } = require('./auth.validators');

const SETUP_LOCK_KEY = 814;

const sanitizeUser = (user) => ({
  id: user.id,
  companyId: user.companyId,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

const setupInitialAdmin = async (body) => {
  if (body?.acceptTerms !== true || body.termsVersion !== LEGAL_VERSION) {
    throw new AppError(
      `Debes aceptar los Términos y condiciones y la Política de tratamiento de datos (versión ${LEGAL_VERSION})`,
      400,
      'TERMS_REQUIRED',
    );
  }
  const { company_name, admin_name, email, password } = validate(setupSchema, body);
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`;

    // En una instalacion local, el setup solo debe ejecutarse una vez.
    const existingCompany = await tx.company.findFirst({
      select: { id: true },
    });

    if (existingCompany) {
      throw new AppError('La empresa inicial ya fue configurada en esta instalacion', 409);
    }

    const existingUser = await tx.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new AppError('El correo electrónico ya se encuentra registrado', 409);
    }

    const company = await tx.company.create({
      data: {
        name: company_name,
      },
    });

    const admin = await tx.user.create({
      data: {
        companyId: company.id,
        name: admin_name,
        email,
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

    const acceptedCompany = await tx.company.update({
      where: { id: company.id },
      data: { termsVersion: LEGAL_VERSION, termsAcceptedAt: new Date(), termsAcceptedById: admin.id },
    });

    return {
      company: acceptedCompany,
      admin,
    };
  });
};

const register = async (companyId, body) => {
  const { name, email, password, role } = validate(registerSchema, body);

  // Evita duplicados antes de llegar a la restriccion unica de la base de datos.
  const existingUser = await usersRepository.findUserByEmail(email);
  if (existingUser) {
    throw new AppError('El correo electrónico ya se encuentra registrado', 409);
  }

  return usersRepository.createUser({
    companyId,
    name,
    email,
    passwordHash: await hashPassword(password),
    role,
  });
};

const login = async (body) => {
  const { email, password } = validate(loginSchema, body);
  const user = await usersRepository.findUserByEmail(email);

  const passwordMatches = await verifyPassword(password, user?.passwordHash);
  if (!user || !user.isActive || !passwordMatches) {
    throw new AppError('Credenciales invalidas', 401);
  }

  return {
    token: signAccessToken(user),
    user: sanitizeUser(user),
  };
};

const changePassword = async (userId, body) => {
  const { currentPassword, newPassword } = validate(changePasswordSchema, body);
  const user = await usersRepository.findUserById(userId);

  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError('La contraseña actual es incorrecta', 400, 'WRONG_PASSWORD');
  }

  await usersRepository.updateUser({
    id: userId,
    companyId: user.companyId,
    data: { passwordHash: await hashPassword(newPassword), ...usersRepository.REVOKE_SESSIONS },
  });

  return { token: signAccessToken(await usersRepository.findUserById(userId)) };
};

const logout = (user) =>
  usersRepository.updateUser({
    id: user.id,
    companyId: user.companyId,
    data: usersRepository.REVOKE_SESSIONS,
  });

module.exports = {
  setupInitialAdmin,
  register,
  login,
  changePassword,
  logout,
  sanitizeUser,
};
