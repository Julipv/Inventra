const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./audit.controller');

router.use(requireAuth);
router.use(requireRoles(...MANAGER_ROLES));

router.get('/recent', controller.recent);

module.exports = router;
