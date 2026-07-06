// src/modules/inventory/inventory.routes.js
// Expone rutas para movimientos y consulta de stock.

const express = require('express');

const router = express.Router();

const inventoryController = require('./inventory.controller');
const { requireAuth } = require('../../core/middlewares/authenticate');

router.use(requireAuth);

// Crea un movimiento de inventario. Algunos tipos quedan pendientes de aprobacion.
router.post('/movement', inventoryController.createMovement);

// Aprueba o rechaza movimientos sensibles como perdidas, danos y ajustes.
router.patch('/movement/:id/approve', inventoryController.approveMovement);
router.patch('/movement/:id/reject', inventoryController.rejectMovement);

// Lista movimientos pendientes para la bandeja de aprobaciones.
router.get('/movements/pending', inventoryController.getPendingMovements);

// Consulta existencias de la empresa del usuario autenticado.
router.get('/stock', inventoryController.getStock);

module.exports = router;
