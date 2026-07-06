// src/modules/products/products.routes.js
// Expone las rutas del catalogo de productos.

const express = require('express');
const router = express.Router();

const productsController = require('./products.controller');
const { requireAuth } = require('../../core/middlewares/authenticate');

router.use(requireAuth);

// Lista productos activos de la empresa del usuario autenticado.
router.get('/', productsController.getAllProducts);

// Crea un producto nuevo para la empresa del usuario autenticado.
router.post('/', productsController.createProduct);

module.exports = router;
