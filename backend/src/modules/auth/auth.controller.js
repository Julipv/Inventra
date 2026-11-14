// src/modules/auth/auth.controller.js
// Controladores HTTP del modulo de autenticacion.

const authService = require('./auth.service');

const setupInitialAdmin = async (req, res, next) => {
  try {
    // Primer arranque: crea la empresa local y el usuario administrador inicial.
    const setup = await authService.setupInitialAdmin(req.body);

    res.status(201).json({
      status: 'success',
      data: setup
    });
  } catch (error) {
    next(error);
  }
};

const register = async (req, res, next) => {
  try {
    // Solo un administrador autenticado crea usuarios dentro de su empresa.
    const user = await authService.register(req.user.companyId, req.body);

    res.status(201).json({
      status: 'success',
      data: user
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const session = await authService.login(req.body);

    res.json({
      status: 'success',
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

const me = async (req, res, next) => {
  try {
    res.json({
      status: 'success',
      data: {
        user: authService.sanitizeUser(req.user),
      },
    });
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user);

    res.json({
      status: 'success',
      data: { message: 'Sesion finalizada.' },
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const session = await authService.changePassword(req.user.id, req.body);

    res.json({
      status: 'success',
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  setupInitialAdmin,
  register,
  login,
  me,
  logout,
  changePassword,
};
