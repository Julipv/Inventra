// src/modules/sales/sales.repository.js
// Acceso a datos y transacciones atómicas para ventas POS.

const crypto = require('crypto');
const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { Prisma } = require('@prisma/client');

const createSale = async ({
  companyId,
  userId,
  customerId,
  idempotencyKey,
  paymentMethod,
  notes,
  subtotal,
  total,
  paidAmount,
  changeAmount,
  items,
}) => {
  const normalizedItems = (items || []).map((item) => ({
    productId: item.productId,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice || 0),
  }));

  const effectiveKey = idempotencyKey || crypto.randomUUID();
  const resolvedSubtotal = subtotal != null ? Number(subtotal) : calculateSubtotal(normalizedItems);
  const resolvedTotal = total != null ? Number(total) : resolvedSubtotal;
  const resolvedPaidAmount = paidAmount != null ? Number(paidAmount) : resolvedTotal;
  const resolvedChangeAmount = changeAmount != null ? Number(changeAmount) : Math.max(0, resolvedPaidAmount - resolvedTotal);

  return prisma.$transaction(async (tx) => {
    const existingSale = await tx.sale.findFirst({
      where: {
        companyId,
        idempotencyKey: effectiveKey,
      },
      include: {
        items: true,
        customer: true,
        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    if (existingSale) {
      return existingSale;
    }

    await validateSaleReferences(tx, {
      companyId,
      userId,
      customerId,
      items: normalizedItems,
    });

    const sale = await tx.sale.create({
      data: {
        companyId,
        createdById: userId,
        customerId: customerId || null,
        idempotencyKey: effectiveKey,
        status: 'COMPLETED',
        paymentMethod: paymentMethod || 'CASH',
        subtotal: resolvedSubtotal,
        total: resolvedTotal,
        paidAmount: resolvedPaidAmount,
        changeAmount: resolvedChangeAmount,
        notes: notes || null,
      },
    });

    for (const item of normalizedItems) {
      const lineTotal = Number(item.quantity) * Number(item.unitPrice);

      await tx.saleItem.create({
        data: {
          saleId: sale.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          companyId,
          productId: item.productId,
          createdById: userId,
          customerId: customerId || null,
          saleId: sale.id,
          type: 'SALE',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          status: 'APPROVED',
          notes: `Venta POS ${sale.id}`,
        },
      });

      await applyStockChange(tx, {
        companyId,
        productId: item.productId,
        quantity: item.quantity,
      });
    }

    return tx.sale.findUnique({
      where: { id: sale.id },
      include: {
        items: true,
        customer: true,
        createdBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });
};

const getSales = async (companyId) => {
  return prisma.sale.findMany({
    where: { companyId },
    include: {
      items: true,
      customer: {
        select: {
          id: true,
          name: true,
        },
      },
      createdBy: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
};

const getSaleById = async (companyId, saleId) => {
  return prisma.sale.findFirst({
    where: {
      companyId,
      id: saleId,
    },
    include: {
      items: true,
      customer: {
        select: {
          id: true,
          name: true,
        },
      },
      createdBy: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
      movements: {
        select: {
          id: true,
          type: true,
          quantity: true,
          status: true,
          createdAt: true,
        },
      },
    },
  });
};

const validateSaleReferences = async (tx, { companyId, userId, customerId, items }) => {
  const user = await tx.user.findFirst({
    where: {
      id: userId,
      companyId,
      isActive: true,
    },
  });

  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404, 'INVALID_USER');
  }

  if (customerId) {
    const customer = await tx.customer.findFirst({
      where: {
        id: customerId,
        companyId,
      },
    });

    if (!customer) {
      throw new AppError('El cliente no existe o no pertenece a la empresa indicada', 404, 'INVALID_CUSTOMER');
    }
  }

  for (const item of items) {
    const product = await tx.product.findFirst({
      where: {
        id: item.productId,
        companyId,
        isActive: true,
      },
    });

    if (!product) {
      throw new AppError('Uno de los productos no existe o no está disponible para esta empresa', 404, 'INVALID_PRODUCT');
    }

    if (item.quantity <= 0) {
      throw new AppError('La cantidad de cada producto debe ser mayor a cero', 400);
    }

    const stockRecord = await tx.inventoryStock.findUnique({
      where: {
        companyId_productId: {
          companyId,
          productId: item.productId,
        },
      },
    });

    const currentQty = stockRecord ? Number(stockRecord.quantity) : 0;
    if (currentQty < item.quantity) {
      throw new AppError(`Stock insuficiente para ${product.name}. Disponible: ${currentQty}`, 400, 'INSUFFICIENT_STOCK');
    }
  }
};

const applyStockChange = async (tx, { companyId, productId, quantity }) => {
  const currentStockRecord = await tx.inventoryStock.findUnique({
    where: {
      companyId_productId: {
        companyId,
        productId,
      },
    },
  });

  const currentQty = currentStockRecord ? Number(currentStockRecord.quantity) : 0;
  const newQty = currentQty - quantity;

  if (newQty < 0) {
    throw new AppError('No hay stock suficiente para completar la venta', 400, 'INSUFFICIENT_STOCK');
  }

  return tx.inventoryStock.upsert({
    where: {
      companyId_productId: {
        companyId,
        productId,
      },
    },
    update: {
      quantity: newQty,
      updatedAt: new Date(),
    },
    create: {
      companyId,
      productId,
      quantity: newQty,
    },
  });
};

const calculateSubtotal = (items) => {
  return items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitPrice || 0)), 0);
};

module.exports = {
  createSale,
  getSales,
  getSaleById,
};
