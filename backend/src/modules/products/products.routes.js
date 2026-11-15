const express = require('express');
const router = express.Router();

const productsController = require('./products.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);

router.get('/', productsController.getAllProducts);
router.get('/:id', productsController.getProductById);
router.post('/', requireRoles(...MANAGER_ROLES), productsController.createProduct);
router.patch('/:id', requireRoles(...MANAGER_ROLES), productsController.updateProduct);
router.delete('/:id', requireRoles(...MANAGER_ROLES), productsController.deleteProduct);

module.exports = router;
