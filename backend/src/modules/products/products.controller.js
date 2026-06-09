const productsService = require('./products.service');

const getAllProducts = async (req, res) => {
  try {
    const products = await productsService.getAllProducts();

    res.json(products);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Error obteniendo productos',
    });
  }
};

const createProduct = async (req, res) => {
  try {
    const product = await productsService.createProduct(req.body);

    res.status(201).json(product);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Error creando producto',
    });
  }
};

module.exports = {
  getAllProducts,
  createProduct,
};