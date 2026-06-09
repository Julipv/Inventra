const express = require('express');

const router = express.Router();

const inventoryController = require('./inventory.controller');

router.post('/movement', inventoryController.createMovement);

router.get('/stock', inventoryController.getStock);

module.exports = router;