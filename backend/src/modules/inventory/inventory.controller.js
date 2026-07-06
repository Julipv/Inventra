// src/modules/inventory/inventory.controller.js
// Controladores HTTP para movimientos y consultas de inventario.

const inventoryService = require('./inventory.service');

const createMovement = async (req, res, next) => {
  try {
    // Registra el movimiento. Si requiere aprobacion, no modifica stock todavia.
    const movement = await inventoryService.createMovement({
      ...req.body,
      company_id: req.user.companyId,
      created_by: req.user.id,
    });
    res.status(201).json({
      status: 'success',
      data: movement
    });
  } catch (error) {
    // next envia el error al manejador global sin dejar la peticion colgada.
    next(error);
  }
};

const approveMovement = async (req, res, next) => {
  try {
    // Aprueba un movimiento pendiente y aplica su efecto real sobre el stock.
    const movement = await inventoryService.approveMovement(req.params.id, {
      approved_by: req.user.id,
    });
    res.json({
      status: 'success',
      data: movement
    });
  } catch (error) {
    next(error);
  }
};

const rejectMovement = async (req, res, next) => {
  try {
    // Rechaza un movimiento pendiente sin alterar existencias.
    const movement = await inventoryService.rejectMovement(req.params.id, {
      reviewed_by: req.user.id,
    });
    res.json({
      status: 'success',
      data: movement
    });
  } catch (error) {
    next(error);
  }
};

const getPendingMovements = async (req, res, next) => {
  try {
    // Bandeja de movimientos sensibles que aun esperan revision.
    const movements = await inventoryService.getPendingMovements(req.user.companyId, req.user.id);
    res.json({
      status: 'success',
      data: movements
    });
  } catch (error) {
    next(error);
  }
};

const getStock = async (req, res, next) => {
  try {
    // El stock se consulta por empresa para evitar mezclar datos entre clientes.
    const stock = await inventoryService.getStock(req.user.companyId);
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
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getStock,
};
