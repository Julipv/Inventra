// Rutas para administracion de usuarios.

const express = require('express');
const router = express.Router();
const usersController = require('./users.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);
router.use(requireRoles(ROLES.ADMIN));

router.get('/', usersController.listUsers);
router.patch('/:id', usersController.updateUser);
router.patch('/:id/deactivate', usersController.deactivateUser);
router.patch('/:id/activate', usersController.activateUser);
router.patch('/:id/password', usersController.resetPassword);

module.exports = router;
