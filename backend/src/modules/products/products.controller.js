// src/modules/products/products.controller.js
// Controladores HTTP para consultas y creacion de productos.

const productsService = require('./products.service');

const getAllProducts = async (req, res, next) => {
  try {
    const products = await productsService.getAllProducts(req.user.companyId);
    
    res.json({
      status: 'success',
      data: products
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const product = await productsService.createProduct({
      ...req.body,
      company_id: req.user.companyId,
    }, req.user.id);
    
    res.status(201).json({
      status: 'success',
      data: product
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllProducts,
  createProduct,
};
