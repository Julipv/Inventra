// src/modules/products/products.controller.js
// Controladores HTTP para consultas y creacion de productos.

const productsService = require('./products.service');

const getAllProducts = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const products = await productsService.getAllProducts(req.user.companyId, { includeInactive });
    res.json({ status: 'success', data: products });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await productsService.getProductById(req.user.companyId, req.params.id);
    res.json({ status: 'success', data: product });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const product = await productsService.createProduct({
      ...req.body,
      companyId: req.user.companyId,
    }, req.user.id);
    res.status(201).json({ status: 'success', data: product });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const product = await productsService.updateProduct(
      req.user.companyId,
      req.params.id,
      req.user.id,
      req.body,
    );
    res.json({ status: 'success', data: product });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    await productsService.deleteProduct(req.user.companyId, req.params.id, req.user.id);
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
