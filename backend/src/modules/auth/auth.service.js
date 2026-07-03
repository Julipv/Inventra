// src/modules/auth/auth.service.js

const usersRepository = require('../users/users.repository');
const bcrypt = require('bcrypt');
const AppError = require('../../core/errors/AppError');

const register = async ({ company_id, name, email, password, role }) => {
  if (!company_id || !name || !email || !password) {
    throw new AppError('Todos los campos son obligatorios para el registro', 400);
  }

  // 1. Validar si el usuario ya existe
  const existingUser = await usersRepository.findUserByEmail(email);
  if (existingUser) {
    throw new AppError('El correo electrónico ya se encuentra registrado', 409);
  }

  // 2. Encriptar la contraseña de forma irreversible
  const saltRounds = 10;
  const passwordHash = await bcrypt.hash(password, saltRounds);

  // 3. Crear el usuario en la base de datos
  return await usersRepository.createUser({
    companyId: company_id,
    name,
    email,
    passwordHash,
    role
  });
};

module.exports = {
  register
};