// src/modules/audit/audit.routes.js

const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./audit.controller');

router.use(requireAuth);
router.use(requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR));

router.get('/recent', controller.recent);

module.exports = router;
