// src/modules/products/products.service.js
// Reglas de negocio para productos antes de consultar o guardar en base de datos.

const productsRepository = require('./products.repository');
const { validateProduct } = require('./products.validators');
const AppError = require('../../core/errors/AppError');
const { PRODUCT_MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const networkService = require('../network/network.service');

const getAllProducts = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para listar productos', 400);
  }
  return productsRepository.getAllProducts(companyId);
};

const createProduct = async (data, userId) => {
  // Valida campos obligatorios, unidad permitida y precio antes de llamar Prisma.
  validateProduct(data);

  if (!userId) {
    throw new AppError('El usuario que crea el producto es obligatorio', 400);
  }

  const product = await productsRepository.createProduct({
    companyId: data.companyId,
    userId,
    allowedRoles: PRODUCT_MANAGER_ROLES,
    providerId: data.provider_id,
    name: data.name,
    code: data.code,
    category: data.category,
    unit: data.unit,
    price: data.price ? Number(data.price) : 0
  });

  await networkService.queueSyncEvent({
    companyId: data.companyId,
    eventType: 'CREATE',
    entityType: 'PRODUCT',
    entityId: product.id,
    payload: {
      productId: product.id,
      companyId: data.companyId,
      name: product.name,
      code: product.code,
      unit: product.unit,
      price: product.price,
    },
  });

  return product;
};

module.exports = {
  getAllProducts,
  createProduct,
};
