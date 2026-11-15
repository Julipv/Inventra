const express = require('express');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { SALE_ROLES, MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const controller = require('./cash.controller');

const router = express.Router();

router.use(requireAuth);

router.post('/open', requireRoles(...SALE_ROLES), controller.open);
router.get('/current', requireRoles(...SALE_ROLES), controller.current);
router.get('/', requireRoles(...MANAGER_ROLES), controller.list);
router.get('/:id/summary', requireRoles(...SALE_ROLES), controller.summary);
router.post('/:id/close', requireRoles(...SALE_ROLES), controller.close);

module.exports = router;
