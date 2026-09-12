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

// Cierra la sesion actual. Como JWT no es revocable sin blacklist, el frontend
// descarta el token; este endpoint existe para que el panel registre el evento.
router.post('/logout', requireAuth, authController.logout);

// Crea usuarios dentro de la empresa local. Solo Admin administra usuarios.
router.post('/register', requireAuth, requireRoles(ROLES.ADMIN), authController.register);

// Devuelve el usuario autenticado actual.
router.get('/me', requireAuth, authController.me);

module.exports = router;
