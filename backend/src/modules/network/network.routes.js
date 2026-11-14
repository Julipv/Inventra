const express = require('express');

const router = express.Router();
const networkController = require('./network.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { authenticateNodeToken, authenticateNodeOrUser } = require('../../core/middlewares/authenticateNode');
const { ROLES } = require('../../shared/constants/roles.constants');

const requireAdminSession = [requireAuth, requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR)];

router.post('/nodes', ...requireAdminSession, networkController.registerNode);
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
