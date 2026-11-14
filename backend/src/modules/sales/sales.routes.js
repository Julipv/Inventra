// src/modules/sales/sales.routes.js
// Expone las rutas del POS para crear y consultar ventas.

const express = require('express');
const salesController = require('./sales.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { MOVEMENT_CREATE_ROLES } = require('../../shared/constants/roles.constants');

const router = express.Router();

router.use(requireAuth);
router.use(requireRoles(...MOVEMENT_CREATE_ROLES.SALE));

router.post('/', salesController.createSale);
router.get('/', salesController.getSales);
router.get('/:id', salesController.getSaleById);

module.exports = router;
