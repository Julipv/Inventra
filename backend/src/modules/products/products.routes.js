// src/modules/products/products.routes.js
// Expone las rutas del catalogo de productos.

const express = require('express');
const router = express.Router();

const productsController = require('./products.controller');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { PRODUCT_MANAGER_ROLES } = require('../../shared/constants/roles.constants');

router.use(requireAuth);

router.get('/', productsController.getAllProducts);
router.get('/:id', productsController.getProductById);
router.post('/', requireRoles(...PRODUCT_MANAGER_ROLES), productsController.createProduct);
router.patch('/:id', requireRoles(...PRODUCT_MANAGER_ROLES), productsController.updateProduct);
router.delete('/:id', requireRoles(...PRODUCT_MANAGER_ROLES), productsController.deleteProduct);

module.exports = router;
