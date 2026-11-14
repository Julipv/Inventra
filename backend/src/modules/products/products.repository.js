// src/modules/products/products.repository.js
// Acceso a datos del catalogo de productos.

const prisma = require('../../core/database/prisma');

const getAllProducts = async (companyId, { includeInactive = false } = {}) => {
  return prisma.product.findMany({
    where: {
      companyId,
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      provider: {
        select: {
          name: true,
          phone: true,
        },
      },
      stocks: {
        select: { quantity: true, updatedAt: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};

const findProductById = async (companyId, productId) => {
  return prisma.product.findFirst({
    where: { id: productId, companyId },
    include: {
      provider: { select: { id: true, name: true } },
      stocks: { select: { quantity: true, updatedAt: true } },
    },
  });
};

const createProduct = (companyId, { provider_id, name, code, category, unit, price }) =>
  prisma.product.create({
    data: { companyId, providerId: provider_id || null, name, code, category, unit, price },
  });

const updateProduct = (companyId, productId, data) =>
  prisma.product.updateMany({ where: { id: productId, companyId }, data });

module.exports = {
  getAllProducts,
  findProductById,
  createProduct,
  updateProduct,
};
