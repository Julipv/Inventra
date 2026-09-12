// src/modules/products/products.repository.js
// Acceso a datos del catalogo de productos.

const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');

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

const createProduct = async ({ companyId, userId, allowedRoles, providerId, name, code, category, unit, price }) => {
  await validateProductManager({ companyId, userId, allowedRoles });

  return prisma.product.create({
    data: {
      companyId,
      providerId: providerId || null,
      name,
      code,
      category,
      unit,
      price,
    },
  });
};

const updateProduct = async ({ companyId, productId, userId, allowedRoles, data }) => {
  await validateProductManager({ companyId, userId, allowedRoles });

  const existing = await prisma.product.findFirst({ where: { id: productId, companyId } });
  if (!existing) {
    throw new AppError('El producto no existe en esta empresa', 404);
  }

  return prisma.product.update({
    where: { id: productId },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.code !== undefined ? { code: data.code.trim() } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.unit !== undefined ? { unit: data.unit } : {}),
      ...(data.price !== undefined ? { price: Number(data.price) } : {}),
      ...(data.providerId !== undefined ? { providerId: data.providerId || null } : {}),
      ...(data.isActive !== undefined ? { isActive: !!data.isActive } : {}),
    },
  });
};

const softDeleteProduct = async ({ companyId, productId, userId, allowedRoles }) => {
  await validateProductManager({ companyId, userId, allowedRoles });
  const existing = await prisma.product.findFirst({ where: { id: productId, companyId } });
  if (!existing) {
    throw new AppError('El producto no existe en esta empresa', 404);
  }
  return prisma.product.update({
    where: { id: productId },
    data: { isActive: false },
  });
};

const validateProductManager = async ({ companyId, userId, allowedRoles }) => {
  const user = await prisma.user.findFirst({
    where: { id: userId, companyId, isActive: true },
  });

  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404);
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AppError('El usuario no tiene permisos para administrar productos', 403);
  }
};

module.exports = {
  getAllProducts,
  findProductById,
  createProduct,
  updateProduct,
  softDeleteProduct,
};
