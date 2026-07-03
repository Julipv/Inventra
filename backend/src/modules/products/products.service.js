// src/modules/products/products.service.js

const productsRepository = require('./products.repository');
const { validateProduct } = require('./products.validators');
const AppError = require('../../core/errors/AppError');

const getAllProducts = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es requerido para listar productos', 400);
  }
  return await productsRepository.getAllProducts(companyId);
};

const createProduct = async (data) => {
  // Ejecuta las validaciones del formato de datos
  validateProduct(data);

  return await productsRepository.createProduct({
    companyId: data.company_id,
    providerId: data.provider_id, // Captura el enlace opcional al proveedor
    name: data.name,
    code: data.code,
    category: data.category,
    unit: data.unit,
    price: data.price ? Number(data.price) : 0
  });
};

module.exports = {
  getAllProducts,
  createProduct,
};