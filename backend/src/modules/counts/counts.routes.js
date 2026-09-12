// src/modules/counts/counts.routes.js

const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./counts.controller');

router.use(requireAuth);

router.get('/', controller.list);
router.get('/:id', controller.get);

router.post('/', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR, ROLES.CASHIER, ROLES.WORKER), controller.create);
router.patch('/:id/approve', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.approve);
router.patch('/:id/reject', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.reject);

module.exports = router;
