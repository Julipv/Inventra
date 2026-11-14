const prisma = require('../../core/database/prisma');
const AppError = require('../../core/errors/AppError');
const { computeTotals, round2 } = require('./sales.validators');

const SALE_INCLUDE = {
  items: true,
  customer: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true, role: true } },
};

const loadLine = async (tx, companyId, { productId, quantity }) => {
  const product = await tx.product.findFirst({ where: { id: productId, companyId, isActive: true } });
  if (!product) {
    throw new AppError('Uno de los productos no existe o no está disponible para esta empresa', 404, 'INVALID_PRODUCT');
  }

  const stock = await tx.inventoryStock.findUnique({ where: { companyId_productId: { companyId, productId } } });
  const available = stock ? Number(stock.quantity) : 0;
  if (available < quantity) {
    throw new AppError(`Stock insuficiente para ${product.name}. Disponible: ${available}`, 400, 'INSUFFICIENT_STOCK');
  }

  return { productId, quantity, unitPrice: Number(product.price), available };
};

const assertCustomer = async (tx, companyId, customerId) => {
  if (!customerId) return;
  const customer = await tx.customer.findFirst({ where: { id: customerId, companyId } });
  if (!customer) {
    throw new AppError('El cliente no existe o no pertenece a la empresa indicada', 404, 'INVALID_CUSTOMER');
  }
};

const createSale = async (tx, { companyId, userId, nodeId, customer_id, idempotency_key, payment_method, paid_amount, notes, items }) => {
  const existing = await tx.sale.findFirst({ where: { companyId, idempotencyKey: idempotency_key }, include: SALE_INCLUDE });
  if (existing) return { sale: existing, created: false };

  const user = await tx.user.findFirst({ where: { id: userId, companyId, isActive: true } });
  if (!user) {
    throw new AppError('El usuario no existe o no pertenece a la empresa indicada', 404, 'INVALID_USER');
  }
  await assertCustomer(tx, companyId, customer_id);

  const lines = [];
  for (const item of items) {
    lines.push(await loadLine(tx, companyId, item));
  }
  const totals = computeTotals(lines, payment_method, paid_amount);

  const sale = await tx.sale.create({
    data: {
      companyId,
      createdById: userId,
      customerId: customer_id ?? null,
      nodeId,
      idempotencyKey: idempotency_key,
      status: 'COMPLETED',
      paymentMethod: payment_method,
      ...totals,
      notes: notes ?? null,
    },
  });

  for (const { productId, quantity, unitPrice, available } of lines) {
    await tx.saleItem.create({
      data: { saleId: sale.id, productId, quantity, unitPrice, lineTotal: round2(quantity * unitPrice) },
    });
    await tx.inventoryMovement.create({
      data: {
        companyId,
        productId,
        createdById: userId,
        customerId: customer_id ?? null,
        saleId: sale.id,
        type: 'SALE',
        quantity,
        unitPrice,
        status: 'APPROVED',
        notes: `Venta POS ${sale.id}`,
      },
    });
    await tx.inventoryStock.update({
      where: { companyId_productId: { companyId, productId } },
      data: { quantity: available - quantity },
    });
  }

  return { sale: await tx.sale.findUnique({ where: { id: sale.id }, include: SALE_INCLUDE }), created: true };
};

const findByIdempotencyKey = (companyId, idempotencyKey) =>
  prisma.sale.findFirst({ where: { companyId, idempotencyKey }, include: SALE_INCLUDE });

const getSales = async (companyId, { limit, cursor, from, to }) => {
  const rows = await prisma.sale.findMany({
    where: { companyId, createdAt: { gte: from, lte: to } },
    include: SALE_INCLUDE,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[limit - 1].id : null };
};

const getSaleById = (companyId, saleId) =>
  prisma.sale.findFirst({
    where: { companyId, id: saleId },
    include: { ...SALE_INCLUDE, movements: { select: { id: true, type: true, quantity: true, status: true, createdAt: true } } },
  });

module.exports = { createSale, findByIdempotencyKey, getSales, getSaleById };
