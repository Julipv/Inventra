const express = require('express');

const router = express.Router();
const networkController = require('./network.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { authenticateNodeToken, authenticateNodeOrUser } = require('../../core/middlewares/authenticateNode');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');

const requireAdminSession = [requireAuth, requireRoles(...MANAGER_ROLES)];

// Públicas: emparejar una caja nueva con su código y prueba de identidad de la Master.
router.post('/pair', networkController.pairNode);
router.post('/proof', networkController.proveIdentity);
router.post('/pairing-codes', ...requireAdminSession, networkController.createPairingCode);
router.post('/nodes', ...requireAdminSession, networkController.registerNode);
router.get('/discrepancies', ...requireAdminSession, networkController.listDiscrepancies);
router.patch('/discrepancies/:id/resolve', ...requireAdminSession, networkController.resolveDiscrepancy);
router.get('/nodes', ...requireAdminSession, networkController.listNodes);
router.get('/nodes/self', authenticateNodeToken, networkController.getSelfNode);
router.post('/nodes/:nodeId/rotate-token', ...requireAdminSession, networkController.rotateNodeToken);
router.post('/sync/queue', ...requireAdminSession, networkController.queueSyncEvent);
router.get('/sync/queue', ...requireAdminSession, networkController.listPendingSyncQueue);
router.post('/sync/queue/process', ...requireAdminSession, networkController.processSyncQueue);
router.post('/sync/queue/process/:nodeId', ...requireAdminSession, networkController.processSyncQueue);

// Estas dos rutas las llaman cajas sin sesión (X-Node-Token) o, como respaldo, un
// admin/supervisor con sesión activa.
router.patch('/nodes/:nodeId/heartbeat', authenticateNodeOrUser, networkController.heartbeatNode);
router.post('/sync/submit', authenticateNodeOrUser, networkController.submitSyncOperations);

module.exports = router;
