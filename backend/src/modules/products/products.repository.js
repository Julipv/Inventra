// src/modules/products/products.repository.js
// Acceso a datos del catalogo de productos.

const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');

const getAllProducts = async (companyId) => {
  // Lista solo productos activos de la empresa solicitada.
  return prisma.product.findMany({
    where: {
      companyId,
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

const createProduct = async ({ companyId, userId, allowedRoles, providerId, name, code, category, unit, price }) => {
  await validateProductManager({
    companyId,
    userId,
    allowedRoles,
  });

  // providerId es opcional porque algunos productos pueden no tener proveedor asociado.
  return prisma.product.create({
    data: {
      companyId,
      providerId: providerId || null,
      name,
      code,
      category,
      unit,
      price
    }
  });
};

const validateProductManager = async ({ companyId, userId, allowedRoles }) => {
  // Solo Admin y Supervisor administran catalogo; cajero y worker solo consultan.
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      companyId,
      isActive: true,
    },
  });

  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404);
  }

  if (!allowedRoles.includes(user.role)) {
    throw new AppError('El usuario no tiene permisos para administrar productos', 403);
  }
};

module.exports = {
  getAllProducts,
  createProduct,
};
