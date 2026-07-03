// src/modules/products/products.controller.js

const productsService = require('./products.service');

const getAllProducts = async (req, res, next) => {
  try {
    // Nota: Temporalmente tomamos el companyId de los headers de la petición
    // hasta que implementemos el sistema de autenticación por tokens JWT.
    const companyId = req.headers['x-company-id'];
    
    const products = await productsService.getAllProducts(companyId);
    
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
    const product = await productsService.createProduct(req.body);
    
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