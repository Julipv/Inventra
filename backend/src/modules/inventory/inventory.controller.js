const inventoryService = require('./inventory.service');

const createMovement = async (req, res, next) => {
  try {
    const movement = await inventoryService.createMovement({
      ...req.body,
      company_id: req.user.companyId,
      created_by: req.user.id,
    });
    res.status(201).json({ status: 'success', data: movement });
  } catch (error) {
    next(error);
  }
};

const approveMovement = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await inventoryService.approveMovement(req.params.id, req.user.id) });
  } catch (error) {
    next(error);
  }
};

const rejectMovement = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await inventoryService.rejectMovement(req.params.id, req.user.id) });
  } catch (error) {
    next(error);
  }
};

const getPendingMovements = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await inventoryService.getPendingMovements(req.user.companyId) });
  } catch (error) {
    next(error);
  }
};

const getLastCost = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await inventoryService.getLastCost(req.user.companyId, req.query) });
  } catch (error) {
    next(error);
  }
};

const getStock = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await inventoryService.getStock(req.user.companyId) });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getLastCost,
  getStock,
};
