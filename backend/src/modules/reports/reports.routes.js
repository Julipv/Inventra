const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./reports.controller');

router.use(requireAuth);

router.get('/sales-by-day', requireRoles(...MANAGER_ROLES), controller.salesByDay);
router.get('/tax-summary', requireRoles(...MANAGER_ROLES), controller.taxSummary);
router.get('/top-products', requireRoles(...MANAGER_ROLES), controller.topProducts);
router.get('/inventory-summary', requireRoles(...MANAGER_ROLES), controller.inventorySummary);
router.get('/low-stock', requireRoles(...MANAGER_ROLES), controller.lowStock);

module.exports = router;
