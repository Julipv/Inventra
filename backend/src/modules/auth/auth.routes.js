// src/modules/auth/auth.routes.js
// Define las rutas publicas relacionadas con autenticacion.

const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

// Crea la empresa local y el primer administrador durante la primera instalacion.
router.post('/setup', authController.setupInitialAdmin);

// Inicia sesion y entrega un token local firmado.
router.post('/login', authController.login);

// Cierra la sesion revocando todos los tokens emitidos al usuario.
router.post('/logout', requireAuth, authController.logout);

// Crea usuarios dentro de la empresa local. Solo Admin administra usuarios.
router.post('/register', requireAuth, requireRoles(ROLES.ADMIN), authController.register);

// Devuelve el usuario autenticado actual.
router.get('/me', requireAuth, authController.me);

// Cambia la contrasena propia y entrega un token nuevo (los anteriores quedan revocados).
router.patch('/me/password', requireAuth, authController.changePassword);

module.exports = router;
