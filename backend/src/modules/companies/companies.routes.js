// src/modules/companies/companies.routes.js
// Rutas protegidas para administrar la empresa local actual.

const express = require('express');

const router = express.Router();
const companiesController = require('./companies.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);
router.use(requireRoles(ROLES.ADMIN));

// La creacion inicial vive en /auth/setup. Aqui se administra la empresa actual.
router.get('/me', companiesController.getCurrentCompany);
router.patch('/me', companiesController.updateCurrentCompany);

module.exports = router;
