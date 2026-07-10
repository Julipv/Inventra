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

  if (data.items.length > 100) {
    throw new AppError('La venta no puede incluir más de 100 productos', 400);
  }

  data.items.forEach((item, index) => {
    if (!item.productId) {
      throw new AppError(`El producto del item ${index + 1} es obligatorio`, 400);
    }

    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
      throw new AppError(`La cantidad del item ${index + 1} debe ser mayor a cero y menor a 100000`, 400);
    }

    const unitPrice = Number(item.unitPrice || 0);
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1000000000) {
      throw new AppError(`El precio del item ${index + 1} es inválido`, 400);
    }
  });
};

module.exports = {
  validateSalePayload,
};
