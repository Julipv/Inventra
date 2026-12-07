const express = require('express');

const router = express.Router();
const controller = require('./mail.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES, SALE_ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);

// Cualquier rol ve si el correo está activo (para mostrar el botón); quien vende puede enviar.
router.get('/status', controller.status);
router.post('/receipt', requireRoles(...SALE_ROLES), controller.sendReceipt);

// Solo el administrador configura el servidor de correo.
router.use(requireRoles(ROLES.ADMIN));
router.get('/settings', controller.getSettings);
router.put('/settings', controller.saveSettings);
router.post('/test', controller.sendTest);

module.exports = router;
