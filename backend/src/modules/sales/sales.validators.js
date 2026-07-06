// src/modules/sales/sales.validators.js
// Validaciones compartidas del payload de ventas POS.

const AppError = require('../../core/errors/AppError');

const validateSalePayload = (data) => {
  if (!data) {
    throw new AppError('El payload de venta es obligatorio', 400);
  }

  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw new AppError('La venta debe incluir al menos un producto', 400);
  }

  data.items.forEach((item, index) => {
    if (!item.productId) {
      throw new AppError(`El producto del item ${index + 1} es obligatorio`, 400);
    }

    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new AppError(`La cantidad del item ${index + 1} debe ser mayor a cero`, 400);
    }

    const unitPrice = Number(item.unitPrice || 0);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new AppError(`El precio del item ${index + 1} es inválido`, 400);
    }
  });
};

module.exports = {
  validateSalePayload,
};
