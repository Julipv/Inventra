const { z } = require('zod');
const { ALLOWED_ROLES } = require('../../shared/constants/roles.constants');
const { passwordField, emailField, nameField, usernameField } = require('../../core/validation/fields');

const setupSchema = z.object({
  company_name: nameField,
  admin_name: nameField,
  username: usernameField,
  email: emailField,
  password: passwordField,
});

const registerSchema = z.object({
  name: nameField,
  username: usernameField,
  email: emailField,
  password: passwordField,
  role: z.enum(ALLOWED_ROLES).optional(),
});

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordField,
});

module.exports = { setupSchema, registerSchema, loginSchema, changePasswordSchema };
