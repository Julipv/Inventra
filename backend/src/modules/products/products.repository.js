// src/modules/products/products.repository.js

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getAllProducts = async (companyId) => {
  return await prisma.product.findMany({
    where: {
      companyId: companyId,
      isActive: true
    },
    include: {
      provider: {
        select: {
          name: true,
          phone: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
};

const createProduct = async ({ companyId, providerId, name, code, category, unit, price }) => {
  return await prisma.product.create({
    data: {
      companyId,
      providerId: providerId || null, // Permite que sea opcional
      name,
      code,
      category,
      unit,
      price
    }
  });
};

module.exports = {
  getAllProducts,
  createProduct,
};