// src/modules/reports/reports.routes.js

const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./reports.controller');

router.use(requireAuth);

router.get('/sales-by-day', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.salesByDay);
router.get('/top-products', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.topProducts);
router.get('/inventory-summary', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.inventorySummary);
router.get('/low-stock', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.lowStock);

module.exports = router;
