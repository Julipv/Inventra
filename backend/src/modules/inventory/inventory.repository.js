// src/modules/inventory/inventory.repository.js
const prisma = require('../../core/database/prisma');

const createMovement = async ({
  company_id,
  product_id,
  created_by,
  type,
  quantity,
  unit_price,
  notes,
}) => {
  const qtyNumber = parseFloat(quantity);
  const priceNumber = unit_price ? parseFloat(unit_price) : null;

  // Ejecutamos una transacción interactiva y atómica
  return await prisma.$transaction(async (tx) => {
    
    // 1. Registrar el movimiento de inventario en el historial
    const movement = await tx.inventoryMovement.create({
      data: {
        companyId: company_id,
        productId: product_id,
        createdById: created_by,
        type: type,
        quantity: qtyNumber,
        unitPrice: priceNumber,
        status: 'APPROVED',
        notes: notes || null,
      },
    });

    // 2. Obtener el stock actual de forma aislada para la combinación única de empresa y producto
    const currentStockRecord = await tx.inventoryStock.findUnique({
      where: {
        companyId_productId: {
          companyId: company_id,
          productId: product_id,
        },
      },
    });

    let currentQty = currentStockRecord ? parseFloat(currentStockRecord.quantity) : 0;
    let newQty = currentQty;

    // 3. Lógica algorítmica para la alteración de existencias
    if (type === 'PURCHASE' || type === 'RETURN') {
      newQty += qtyNumber;
    } else if (['SALE', 'LOSS', 'DAMAGE', 'ADJUSTMENT'].includes(type)) {
      newQty -= qtyNumber;
    }

    // Regla de Oro Comercial: Validación estricta contra stock negativo
    if (newQty < 0) {
      throw new Error(`Operación rechazada por el sistema: Stock insuficiente. Existencias disponibles: ${currentQty}`);
    }

    // 4. Operación Upsert (Actualiza si existe la combinación, inserta si es el primer registro)
    await tx.inventoryStock.upsert({
      where: {
        companyId_productId: {
          companyId: company_id,
          productId: product_id,
        },
      },
      update: {
        quantity: newQty,
        updatedAt: new Date(),
      },
      create: {
        companyId: company_id,
        productId: product_id,
        quantity: newQty,
      },
    });

    return movement;
  });
};

const getStock = async () => {
  return await prisma.inventoryStock.findMany({
    include: {
      product: {
        select: {
          name: true,
          code: true,
          unit: true,
        },
      },
    },
  });
};

module.exports = {
  createMovement,
  getStock,
};