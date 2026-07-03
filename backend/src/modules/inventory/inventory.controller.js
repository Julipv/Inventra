// src/modules/inventory/inventory.controller.js

const inventoryService = require('./inventory.service');

const createMovement = async (req, res, next) => {
  try {
    const movement = await inventoryService.createMovement(req.body);
    res.status(201).json({
      status: 'success',
      data: movement
    });
  } catch (error) {
    // next envía el error directamente al manejador global sin colgar Express
    next(error);
  }
};

const getStock = async (req, res, next) => {
  try {
    const stock = await inventoryService.getStock();
    res.json({
      status: 'success',
      data: stock
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMovement,
  getStock,
};