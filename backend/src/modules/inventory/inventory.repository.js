// src/modules/inventory/inventory.repository.js
// Acceso a datos y transacciones atomicas del inventario.

const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { Prisma } = require('@prisma/client');
const { MOVEMENT_REVIEW_ROLES } = require('../../shared/constants/roles.constants');

const createMovement = async ({
  company_id,
  product_id,
  created_by,
  type,
  quantity,
  unit_price,
  status,
  allowed_roles,
  notes,
}) => {
  const qtyNumber = parseFloat(quantity);
  const priceNumber = unit_price ? parseFloat(unit_price) : null;

  const movementStatus = status || 'APPROVED';

  // La transaccion asegura que el movimiento y el stock se guarden juntos o no se guarden.
  return prisma.$transaction(async (tx) => {
    await validateMovementReferences(tx, {
      companyId: company_id,
      productId: product_id,
      userId: created_by,
      allowedRoles: allowed_roles,
    });
    
    // Primero se registra el historial. Los movimientos sensibles pueden quedar pendientes.
    const movement = await tx.inventoryMovement.create({
      data: {
        companyId: company_id,
        productId: product_id,
        createdById: created_by,
        type: type,
        quantity: qtyNumber,
        unitPrice: priceNumber,
        status: movementStatus,
        notes: notes || null,
      },
    });

    // Solo los movimientos aprobados aplican cambios reales al stock.
    if (movementStatus === 'APPROVED') {
      await applyStockChange(tx, {
        companyId: company_id,
        productId: product_id,
        type,
        quantity: qtyNumber,
      });
    }

    return movement;
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });
};

const approveMovement = async ({ movementId, approvedBy }) => {
  return prisma.$transaction(async (tx) => {
    const movement = await tx.inventoryMovement.findUnique({
      where: { id: movementId },
    });

    if (!movement) {
      throw new AppError('El movimiento solicitado no existe', 404);
    }

    if (movement.status !== 'PENDING') {
      throw new AppError('Solo se pueden aprobar movimientos pendientes', 400);
    }

    await validateMovementReferences(tx, {
      companyId: movement.companyId,
      productId: movement.productId,
      userId: approvedBy,
      allowedRoles: MOVEMENT_REVIEW_ROLES,
      permissionMessage: 'El usuario no tiene permisos para revisar este movimiento',
    });

    await applyStockChange(tx, {
      companyId: movement.companyId,
      productId: movement.productId,
      type: movement.type,
      quantity: parseFloat(movement.quantity),
    });

    // La aprobacion queda sellada con usuario y fecha para auditoria.
    return tx.inventoryMovement.update({
      where: { id: movementId },
      data: {
        status: 'APPROVED',
        approvedById: approvedBy,
        approvedAt: new Date(),
      },
    });
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });
};

const rejectMovement = async ({ movementId, reviewedBy }) => {
  return prisma.$transaction(async (tx) => {
    const movement = await tx.inventoryMovement.findUnique({
      where: { id: movementId },
    });

    if (!movement) {
      throw new AppError('El movimiento solicitado no existe', 404);
    }

    if (movement.status !== 'PENDING') {
      throw new AppError('Solo se pueden rechazar movimientos pendientes', 400);
    }

    await validateMovementReferences(tx, {
      companyId: movement.companyId,
      productId: movement.productId,
      userId: reviewedBy,
      allowedRoles: MOVEMENT_REVIEW_ROLES,
      permissionMessage: 'El usuario no tiene permisos para revisar este movimiento',
    });

    // Un rechazo se audita sin alterar existencias.
    return tx.inventoryMovement.update({
      where: { id: movementId },
      data: {
        status: 'REJECTED',
        approvedById: reviewedBy,
        approvedAt: new Date(),
      },
    });
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  });
};

const getStock = async (companyId) => {
  // Filtra por empresa para no exponer inventario de otras companias.
  return prisma.inventoryStock.findMany({
    where: {
      companyId,
    },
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

const getPendingMovements = async (companyId, reviewerId) => {
  await validateUserRole(prisma, {
    companyId,
    userId: reviewerId,
    allowedRoles: MOVEMENT_REVIEW_ROLES,
    message: 'El usuario no tiene permisos para ver movimientos pendientes',
  });

  // Bandeja de revision para supervisores y administradores.
  return prisma.inventoryMovement.findMany({
    where: {
      companyId,
      status: 'PENDING',
    },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          code: true,
          unit: true,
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
      createdAt: 'asc',
    },
  });
};

const validateUserRole = async (client, { companyId, userId, allowedRoles, message }) => {
  const user = await client.user.findFirst({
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
    throw new AppError(message, 403);
  }
};

const validateMovementReferences = async (tx, {
  companyId,
  productId,
  userId,
  allowedRoles,
  permissionMessage = 'El usuario no tiene permisos para crear este tipo de movimiento',
}) => {
  // Garantiza que producto y usuario pertenezcan a la misma empresa del movimiento.
  const product = await tx.product.findFirst({
    where: {
      id: productId,
      companyId,
      isActive: true,
    },
  });

  const user = await tx.user.findFirst({
    where: {
      id: userId,
      companyId,
      isActive: true,
    },
  });

  if (!product) {
    throw new AppError('El producto no existe o no pertenece a la empresa indicada', 404);
  }

  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404);
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AppError(permissionMessage, 403);
  }
};

const applyStockChange = async (tx, { companyId, productId, type, quantity }) => {
  const currentStockRecord = await tx.inventoryStock.findUnique({
    where: {
      companyId_productId: {
        companyId,
        productId,
      },
    },
  });

  const currentQty = currentStockRecord ? parseFloat(currentStockRecord.quantity) : 0;
  const newQty = calculateNewStockQuantity(type, currentQty, quantity);

  // El sistema no permite existencias negativas en ningun flujo.
  if (newQty < 0) {
    throw new AppError(`Operacion rechazada por stock insuficiente. Existencias disponibles: ${currentQty}`, 400);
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

const calculateNewStockQuantity = (type, currentQty, movementQty) => {
  if (type === 'PURCHASE' || type === 'RETURN') {
    return currentQty + movementQty;
  }

  if (['SALE', 'LOSS', 'DAMAGE', 'ADJUSTMENT'].includes(type)) {
    return currentQty - movementQty;
  }

  return currentQty;
};

module.exports = {
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getStock,
};
