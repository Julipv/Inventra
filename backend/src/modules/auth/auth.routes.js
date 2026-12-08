const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

// Crea la empresa local y el primer administrador durante la primera instalación.
router.post('/setup', authController.setupInitialAdmin);

// Si ya hay una empresa al configurar: recuperar el acceso o empezar de cero (solo desde la caja principal).
router.use('/setup', require('./setup-recovery'));

router.post('/login', authController.login);

// Cierra la sesión revocando todos los tokens emitidos al usuario.
router.post('/logout', requireAuth, authController.logout);

// Crea usuarios dentro de la empresa local. Solo Admin administra usuarios.
router.post('/register', requireAuth, requireRoles(ROLES.ADMIN), authController.register);

router.get('/me', requireAuth, authController.me);

// Cambia la contraseña propia y entrega un token nuevo (los anteriores quedan revocados).
router.patch('/me/password', requireAuth, authController.changePassword);

module.exports = router;
