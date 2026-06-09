const inventoryService = require('./inventory.service');

const createMovement = async (req, res) => {
  try {
    const movement = await inventoryService.createMovement(req.body);

    res.status(201).json(movement);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: error.message,
    });
  }
};

const getStock = async (req, res) => {
  try {
    const stock = await inventoryService.getStock();

    res.json(stock);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  createMovement,
  getStock,
};