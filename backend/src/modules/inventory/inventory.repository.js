const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { runSerializable } = require('../../core/database/serializable');
const { findActiveUserWithRole } = require('../../core/security/users');
const { MANAGER_ROLES, MOVEMENT_TYPES_REQUIRING_APPROVAL, ROLES } = require('../../shared/constants/roles.constants');

const STOCK_INCREASING_TYPES = ['PURCHASE', 'RETURN', 'ADJUSTMENT_IN'];

const calculateNewStockQuantity = (type, currentQty, movementQty) =>
  STOCK_INCREASING_TYPES.includes(type) ? currentQty + movementQty : currentQty - movementQty;

// Se aplica ya si lo hace un ADMIN, la empresa no exige aprobación o es la primera carga (entrada sin historial).
const resolveMovementStatus = ({ type, role, approvalsRequired, hasHistory }) => {
  const autoApplies = !MOVEMENT_TYPES_REQUIRING_APPROVAL.includes(type)
    || role === ROLES.ADMIN
    || !approvalsRequired
    || (!hasHistory && STOCK_INCREASING_TYPES.includes(type));
  return autoApplies ? 'APPROVED' : 'PENDING';
};

const approvalsRequired = async (tx, companyId) =>
  (await tx.company.findUnique({ where: { id: companyId }, select: { requireMovementApproval: true } })).requireMovementApproval;

const insufficientStock = (available) =>
  new AppError(`Operación rechazada por stock insuficiente. Existencias disponibles: ${available}`, 400);

// Único punto que escribe InventoryStock: el stock nunca queda negativo, salvo ventas sin conexión
// ya cobradas (allowNegative), que quedan señaladas como diferencia. Cada flujo aporta su error.
const applyStockChange = async (tx, { companyId, productId, type, quantity, allowNegative = false }, onInsufficient = insufficientStock) => {
  const where = { companyId_productId: { companyId, productId } };
  const current = await tx.inventoryStock.findUnique({ where });
  const available = current ? Number(current.quantity) : 0;
  const newQty = calculateNewStockQuantity(type, available, quantity);
  if (newQty < 0 && !allowNegative) throw onInsufficient(available);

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
  return findActiveUserWithRole(tx, { companyId, userId, roles, forbiddenMessage });
};

const REVIEW_FORBIDDEN = 'El usuario no tiene permisos para revisar este movimiento';

const createMovement = ({ company_id, product_id, created_by, type, quantity, unit_price, provider_id, update_cost, allowed_roles, notes }) =>
  runSerializable(async (tx) => {
    const user = await validateMovementReferences(tx, {
      companyId: company_id,
      productId: product_id,
      userId: created_by,
      roles: allowed_roles,
      forbiddenMessage: 'El usuario no tiene permisos para crear este tipo de movimiento',
    });
    if (provider_id && !(await tx.provider.findFirst({ where: { id: provider_id, companyId: company_id }, select: { id: true } }))) {
      throw new AppError('El proveedor no existe o no pertenece a la empresa', 404);
    }
    // Primera carga: sin existencias y sin ningún movimiento aplicado antes.
    const stock = await tx.inventoryStock.findUnique({
      where: { companyId_productId: { companyId: company_id, productId: product_id } },
    });
    const available = Number(stock?.quantity ?? 0);
    if (calculateNewStockQuantity(type, available, quantity) < 0) throw insufficientStock(available);
    const hasHistory = available > 0 || Boolean(await tx.inventoryMovement.findFirst({
      where: { companyId: company_id, productId: product_id, status: 'APPROVED' },
      select: { id: true },
    }));
    const status = resolveMovementStatus({
      type,
      role: user.role,
      approvalsRequired: await approvalsRequired(tx, company_id),
      hasHistory,
    });

    const movement = await tx.inventoryMovement.create({
      data: {
        companyId: company_id,
        productId: product_id,
        createdById: created_by,
        type,
        quantity,
        unitPrice: unit_price ?? null,
        providerId: provider_id ?? null,
        status,
        notes: notes || null,
      },
    });

    // Los movimientos pendientes no tocan el stock hasta ser aprobados.
    if (status === 'APPROVED') {
      await applyStockChange(tx, { companyId: company_id, productId: product_id, type, quantity });
      // El costo del producto lo cambian los mismos roles que editan productos.
      if (update_cost && MANAGER_ROLES.includes(user.role)) {
        await tx.product.update({ where: { id: product_id }, data: { cost: unit_price } });
      }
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

const getLastCost = async ({ companyId, productId, providerId }) => {
  const last = providerId
    ? await prisma.inventoryMovement.findFirst({
      where: { companyId, productId, providerId, type: 'PURCHASE', status: 'APPROVED', unitPrice: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { unitPrice: true },
    })
    : null;
  if (last) return { unitPrice: Number(last.unitPrice), source: 'provider' };
  const product = await prisma.product.findFirst({ where: { id: productId, companyId }, select: { cost: true } });
  if (!product) throw new AppError('El producto no existe o no pertenece a la empresa indicada', 404);
  return { unitPrice: product.cost == null ? null : Number(product.cost), source: 'product' };
};

const getStock = (companyId) =>
  prisma.inventoryStock.findMany({
    where: { companyId, product: { isActive: true } },
    include: {
      product: {
        select: {
          name: true,
          code: true,
          unit: true,
          cost: true,
          providerId: true,
          // Sin movimientos aplicados + stock 0 = primera carga (ver resolveMovementStatus).
          _count: { select: { movements: { where: { status: 'APPROVED' } } } },
        },
      },
    },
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
  resolveMovementStatus,
  approvalsRequired,
  applyStockChange,
  createMovement,
  approveMovement,
  rejectMovement,
  getPendingMovements,
  getLastCost,
  getStock,
};
