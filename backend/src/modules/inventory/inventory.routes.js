const express = require('express');
const inventoryController = require('./inventory.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');

const router = express.Router();

router.use(requireAuth);

// Los permisos de crear/aprobar/rechazar dependen del tipo y la empresa del movimiento; se validan en el repositorio.
router.post('/movement', inventoryController.createMovement);
router.patch('/movement/:id/approve', inventoryController.approveMovement);
router.patch('/movement/:id/reject', inventoryController.rejectMovement);
router.get('/movements/pending', requireRoles(...MANAGER_ROLES), inventoryController.getPendingMovements);
router.get('/stock', inventoryController.getStock);
router.get('/last-cost', inventoryController.getLastCost);

module.exports = router;
