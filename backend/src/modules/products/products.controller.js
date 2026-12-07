const productsService = require('./products.service');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');

// El costo solo lo ven quienes administran: a la caja no le hace falta saber el margen.
const forRole = (role) => (product) => {
  if (MANAGER_ROLES.includes(role) || !product) return product;
  const { cost, ...rest } = product;
  return rest;
};

const getAllProducts = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const products = await productsService.getAllProducts(req.user.companyId, { includeInactive });
    res.json({ status: 'success', data: products.map(forRole(req.user.role)) });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await productsService.getProductById(req.user.companyId, req.params.id);
    res.json({ status: 'success', data: forRole(req.user.role)(product) });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const product = await productsService.createProduct(req.user.companyId, req.body);
    res.status(201).json({ status: 'success', data: product });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const product = await productsService.updateProduct(req.user.companyId, req.params.id, req.body);
    res.json({ status: 'success', data: product });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    await productsService.deleteProduct(req.user.companyId, req.params.id);
    res.status(204).json({ status: 'success' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
