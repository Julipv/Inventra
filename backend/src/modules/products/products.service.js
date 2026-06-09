const productsRepository = require('./products.repository');

const {
  validateProduct,
} = require('./products.validators');

const getAllProducts = async () => {
  return await productsRepository.getAllProducts();
};

const createProduct = async (data) => {
  const {
    company_id,
    name,
    code,
    category,
    unit,
    price,
  } = data;

  if (!name || !code || !unit) {
    throw new Error('Faltan campos obligatorios');
  }

    validateProduct(data);

  return await productsRepository.createProduct({
    company_id,
    name,
    code,
    category,
    unit,
    price,
  });
};

module.exports = {
  getAllProducts,
  createProduct,
};