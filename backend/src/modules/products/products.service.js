// src/modules/products/products.service.js
// Reglas de negocio para productos antes de consultar o guardar en base de datos.

const productsRepository = require('./products.repository');
const { validateProduct } = require('./products.validators');
const AppError = require('../../core/errors/AppError');
const { PRODUCT_MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const networkService = require('../network/network.service');

const getAllProducts = async (companyId, options) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para listar productos', 400);
  }
  return productsRepository.getAllProducts(companyId, options);
};

const getProductById = async (companyId, productId) => {
  if (!companyId || !productId) {
    throw new AppError('companyId y productId son obligatorios', 400);
  }
  const product = await productsRepository.findProductById(companyId, productId);
  if (!product) throw new AppError('Producto no encontrado', 404);
  return product;
};

const createProduct = async (data, userId) => {
  validateProduct(data);
  if (!userId) throw new AppError('El usuario que crea el producto es obligatorio', 400);

  const product = await productsRepository.createProduct({
    companyId: data.companyId,
    userId,
    allowedRoles: PRODUCT_MANAGER_ROLES,
    providerId: data.provider_id,
    name: data.name,
    code: data.code,
    category: data.category,
    unit: data.unit,
    price: data.price ? Number(data.price) : 0,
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

const updateProduct = async (companyId, productId, userId, data) => {
  validateProduct({ ...data, name: data.name, code: data.code, unit: data.unit, price: data.price });
  const updated = await productsRepository.updateProduct({
    companyId,
    productId,
    userId,
    allowedRoles: PRODUCT_MANAGER_ROLES,
    data,
  });

  await networkService.queueSyncEvent({
    companyId,
    eventType: 'UPDATE',
    entityType: 'PRODUCT',
    entityId: productId,
    payload: { productId, companyId, name: updated.name, code: updated.code, unit: updated.unit, price: updated.price, isActive: updated.isActive },
  });

  return updated;
};

const deleteProduct = async (companyId, productId, userId) => {
  await productsRepository.softDeleteProduct({
    companyId,
    productId,
    userId,
    allowedRoles: PRODUCT_MANAGER_ROLES,
  });

  await networkService.queueSyncEvent({
    companyId,
    eventType: 'DELETE',
    entityType: 'PRODUCT',
    entityId: productId,
    payload: { productId, companyId },
  });
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
