// src/modules/customers/customers.routes.js

const express = require('express');
const router = express.Router();
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES, SALE_ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./customers.controller');

router.use(requireAuth);

router.get('/', controller.list);
router.post('/', requireRoles(...SALE_ROLES), controller.create);
router.patch('/:id', requireRoles(...SALE_ROLES), controller.update);
router.delete('/:id', requireRoles(ROLES.ADMIN, ROLES.SUPERVISOR), controller.remove);

module.exports = router;
