const { z } = require('zod');
const { ALLOWED_ROLES } = require('../../shared/constants/roles.constants');
const { passwordField, emailField, nameField, usernameField } = require('../../core/validation/fields');

const updateUserSchema = z.object({
  name: nameField.optional(),
  email: emailField.optional(),
  username: usernameField.optional(),
  role: z.enum(ALLOWED_ROLES).optional(),
});

const resetPasswordSchema = z.object({ password: passwordField });

module.exports = { updateUserSchema, resetPasswordSchema };
