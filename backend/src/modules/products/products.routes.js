const express = require('express');
const router = express.Router();

const productsController = require('./products.controller');

router.get('/', productsController.getAllProducts);

router.post('/', productsController.createProduct);

module.exports = router;