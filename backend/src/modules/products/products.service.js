// src/modules/products/products.service.js
// Reglas de negocio para productos antes de consultar o guardar en base de datos.

const productsRepository = require('./products.repository');
const { validateProduct } = require('./products.validators');
const AppError = require('../../core/errors/AppError');
const { PRODUCT_MANAGER_ROLES } = require('../../shared/constants/roles.constants');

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

  return productsRepository.createProduct({
    companyId: data.company_id,
    userId,
    allowedRoles: PRODUCT_MANAGER_ROLES,
    providerId: data.provider_id,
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
