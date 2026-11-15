const express = require('express');
const salesController = require('./sales.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { SALE_ROLES, MANAGER_ROLES } = require('../../shared/constants/roles.constants');

const router = express.Router();

router.use(requireAuth);
router.use(requireRoles(...SALE_ROLES));

router.post('/', salesController.createSale);
router.get('/', salesController.getSales);
router.get('/:id', salesController.getSaleById);
router.post('/:id/void', requireRoles(...MANAGER_ROLES), salesController.voidSale);
router.post('/:id/returns', requireRoles(...MANAGER_ROLES), salesController.createReturn);

module.exports = router;
