// src/modules/products/products.service.js
// Reglas de negocio para productos antes de consultar o guardar en base de datos.

const productsRepository = require('./products.repository');
const providersRepository = require('../providers/providers.repository');
const validate = require('../../core/validation/validate');
const { productCreateSchema, productUpdateSchema } = require('./products.validators');
const AppError = require('../../core/errors/AppError');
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

const assertProvider = async (companyId, providerId) => {
  if (providerId && !(await providersRepository.findProviderById(companyId, providerId))) {
    throw new AppError('Proveedor no encontrado', 404);
  }
};

const createProduct = async (companyId, body) => {
  const data = validate(productCreateSchema, body);
  await assertProvider(companyId, data.provider_id);
  const product = await productsRepository.createProduct(companyId, data);

  await networkService.queueSyncEvent({
    companyId,
    eventType: 'CREATE',
    entityType: 'PRODUCT',
    entityId: product.id,
    payload: {
      productId: product.id,
      companyId,
      name: product.name,
      code: product.code,
      unit: product.unit,
      price: product.price,
    },
  });

  return product;
};

const updateProduct = async (companyId, productId, body) => {
  const data = validate(productUpdateSchema, body);
  await assertProvider(companyId, data.providerId);
  const { count } = await productsRepository.updateProduct(companyId, productId, data);
  if (count === 0) throw new AppError('El producto no existe en esta empresa', 404);
  const updated = await productsRepository.findProductById(companyId, productId);

  await networkService.queueSyncEvent({
    companyId,
    eventType: 'UPDATE',
    entityType: 'PRODUCT',
    entityId: productId,
    payload: { productId, companyId, name: updated.name, code: updated.code, unit: updated.unit, price: updated.price, isActive: updated.isActive },
  });

  return updated;
};

const deleteProduct = async (companyId, productId) => {
  const { count } = await productsRepository.updateProduct(companyId, productId, { isActive: false });
  if (count === 0) throw new AppError('El producto no existe en esta empresa', 404);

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
