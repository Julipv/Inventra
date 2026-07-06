// Controladores HTTP para administracion de usuarios.

const usersService = require('./users.service');

const listUsers = async (req, res, next) => {
  try {
    const users = await usersService.listUsers(req.user.companyId);

    res.json({
      status: 'success',
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const user = await usersService.updateUser({
      companyId: req.user.companyId,
      targetUserId: req.params.id,
      actorUserId: req.user.id,
      data: req.body,
    });

    res.json({
      status: 'success',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const deactivateUser = async (req, res, next) => {
  try {
    const user = await usersService.setUserActiveStatus({
      companyId: req.user.companyId,
      targetUserId: req.params.id,
      actorUserId: req.user.id,
      isActive: false,
    });

    res.json({
      status: 'success',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const activateUser = async (req, res, next) => {
  try {
    const user = await usersService.setUserActiveStatus({
      companyId: req.user.companyId,
      targetUserId: req.params.id,
      actorUserId: req.user.id,
      isActive: true,
    });

    res.json({
      status: 'success',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const user = await usersService.resetPassword({
      companyId: req.user.companyId,
      targetUserId: req.params.id,
      password: req.body.password,
    });

    res.json({
      status: 'success',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listUsers,
  updateUser,
  deactivateUser,
  activateUser,
  resetPassword,
};
