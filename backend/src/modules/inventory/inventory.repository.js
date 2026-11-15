const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { runSerializable } = require('../../core/database/serializable');
const { findActiveUserWithRole } = require('../../core/security/users');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');

const STOCK_INCREASING_TYPES = ['PURCHASE', 'RETURN', 'ADJUSTMENT_IN'];

const calculateNewStockQuantity = (type, currentQty, movementQty) =>
  STOCK_INCREASING_TYPES.includes(type) ? currentQty + movementQty : currentQty - movementQty;

const insufficientStock = (available) =>
  new AppError(`Operación rechazada por stock insuficiente. Existencias disponibles: ${available}`, 400);

// Único punto que escribe InventoryStock: el stock nunca queda negativo; cada flujo aporta su error.
const applyStockChange = async (tx, { companyId, productId, type, quantity }, onInsufficient = insufficientStock) => {
  const where = { companyId_productId: { companyId, productId } };
  const current = await tx.inventoryStock.findUnique({ where });
  const available = current ? Number(current.quantity) : 0;
  const newQty = calculateNewStockQuantity(type, available, quantity);
  if (newQty < 0) throw onInsufficient(available);

  return tx.inventoryStock.upsert({
    where,
    update: { quantity: newQty, updatedAt: new Date() },
    create: { companyId, productId, quantity: newQty },
  });
};

// Producto y usuario deben pertenecer a la empresa del movimiento.
const validateMovementReferences = async (tx, { companyId, productId, userId, roles, forbiddenMessage }) => {
  const product = await tx.product.findFirst({ where: { id: productId, companyId, isActive: true } });
  if (!product) {
    throw new AppError('El producto no existe o no pertenece a la empresa indicada', 404);
  }
  await findActiveUserWithRole(tx, { companyId, userId, roles, forbiddenMessage });
};

const REVIEW_FORBIDDEN = 'El usuario no tiene permisos para revisar este movimiento';

const createMovement = ({ company_id, product_id, created_by, type, quantity, unit_price, status, allowed_roles, notes }) =>
  runSerializable(async (tx) => {
    await validateMovementReferences(tx, {
      companyId: company_id,
      productId: product_id,
      userId: created_by,
      roles: allowed_roles,
      forbiddenMessage: 'El usuario no tiene permisos para crear este tipo de movimiento',
    });

    const movement = await tx.inventoryMovement.create({
      data: {
        companyId: company_id,
        productId: product_id,
        createdById: created_by,
        type,
        quantity,
        unitPrice: unit_price ?? null,
        status,
        notes: notes || null,
      },
    });

    // Los movimientos pendientes no tocan el stock hasta ser aprobados.
    if (status === 'APPROVED') {
      await applyStockChange(tx, { companyId: company_id, productId: product_id, type, quantity });
    }

    return movement;
  });

const findPendingMovement = async (tx, movementId, verb, reviewerId) => {
  const movement = await tx.inventoryMovement.findUnique({ where: { id: movementId } });
  if (!movement) {
    throw new AppError('El movimiento solicitado no existe', 404);
  }
  if (movement.status !== 'PENDING') {
    throw new AppError(`Solo se pueden ${verb} movimientos pendientes`, 400);
  }
  await validateMovementReferences(tx, {
    companyId: movement.companyId,
    productId: movement.productId,
    userId: reviewerId,
    roles: MANAGER_ROLES,
    forbiddenMessage: REVIEW_FORBIDDEN,
  });
  return movement;
};

const approveMovement = ({ movementId, approvedBy }) =>
  runSerializable(async (tx) => {
    const movement = await findPendingMovement(tx, movementId, 'aprobar', approvedBy);
    await applyStockChange(tx, {
      companyId: movement.companyId,
      productId: movement.productId,
      type: movement.type,
      quantity: Number(movement.quantity),
    });
    return tx.inventoryMovement.update({
      where: { id: movementId },
      data: { status: 'APPROVED', approvedById: approvedBy, approvedAt: new Date() },
    });
  });

const rejectMovement = ({ movementId, reviewedBy }) =>
  runSerializable(async (tx) => {
    await findPendingMovement(tx, movementId, 'rechazar', reviewedBy);
    return tx.inventoryMovement.update({
      where: { id: movementId },
      data: { status: 'REJECTED', approvedById: reviewedBy, approvedAt: new Date() },
    });
  });

const getStock = (companyId) =>
  prisma.inventoryStock.findMany({
    where: { companyId, product: { isActive: true } },
    include: { product: { select: { name: true, code: true, unit: true } } },
  });

const getPendingMovements = (companyId) =>
  prisma.inventoryMovement.findMany({
    where: { companyId, status: 'PENDING' },
    include: {
      product: { select: { id: true, name: true, code: true, unit: true } },
      createdBy: { select: { id: true, name: true, role: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

module.exports = {
  calculateNewStockQuantity,
  applyStockChange,
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getStock,
};
