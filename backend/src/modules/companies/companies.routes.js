const express = require('express');

const router = express.Router();
const companiesController = require('./companies.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);

// Cualquier rol imprime comprobantes: solo se exponen los datos del encabezado.
router.get('/me/receipt', companiesController.getReceiptHeader);
router.get('/me/policy', companiesController.getPolicy);

// La creación inicial vive en /auth/setup. Aquí se administra la empresa actual.
router.use(requireRoles(ROLES.ADMIN));
router.get('/me', companiesController.getCurrentCompany);
router.patch('/me', companiesController.updateCurrentCompany);

module.exports = router;
