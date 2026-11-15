const AppError = require('../../core/errors/AppError');
const { round2 } = require('./sales.validators');
const { applyStockChange } = require('../inventory/inventory.repository');
const cashRepository = require('../cash/cash.repository');

const assertCompleted = (sale) => {
  if (sale.status !== 'COMPLETED') throw new AppError('La venta está anulada', 409, 'SALE_NOT_VOIDABLE');
};

const restock = async (tx, sale, userId, { productId, unitPrice }, quantity, notes) => {
  await applyStockChange(tx, { companyId: sale.companyId, productId, type: 'RETURN', quantity });
  await tx.inventoryMovement.create({
    data: {
      companyId: sale.companyId,
      productId,
      createdById: userId,
      customerId: sale.customerId,
      saleId: sale.id,
      type: 'RETURN',
      quantity,
      unitPrice,
      status: 'APPROVED',
      notes,
    },
  });
};

const voidSale = async (tx, sale, userId, reason) => {
  assertCompleted(sale);
  if (sale.returns.length) throw new AppError('La venta tiene devoluciones', 409, 'SALE_NOT_VOIDABLE');
  if (sale.cashSessionId && (await cashRepository.findById(tx, sale.companyId, sale.cashSessionId)).status === 'CLOSED') {
    throw new AppError('La caja de la venta ya está cerrada', 409, 'CASH_SESSION_CLOSED');
  }

  for (const item of sale.items) {
    await restock(tx, sale, userId, item, Number(item.quantity), `Anulación venta ${sale.id}`);
  }
  await tx.sale.update({
    where: { id: sale.id },
    data: { status: 'VOIDED', voidedById: userId, voidedAt: new Date(), voidReason: reason },
  });
};

const priceLine = (sale, { saleItemId, quantity }) => {
  const item = sale.items.find(({ id }) => id === saleItemId);
  if (!item) throw new AppError('La línea no pertenece a la venta', 404, 'INVALID_SALE_ITEM');
  const sold = Number(item.quantity);
  if (round2(item.returnedQuantity + quantity) > sold) {
    throw new AppError(`Se devuelve más de lo vendido. Disponible: ${round2(sold - item.returnedQuantity)}`, 400, 'RETURN_EXCEEDS_SOLD');
  }
  // The line's last return takes the remainder so partial refunds add up to the exact line amounts.
  const isLast = round2(item.returnedQuantity + quantity) === sold;
  const share = (amount, alreadyReturned) =>
    round2(isLast ? Number(amount) - alreadyReturned : Number(amount) * quantity / sold);
  return {
    item,
    quantity,
    amount: share(item.lineTotal, item.returnedAmount),
    taxAmount: share(item.taxAmount, item.returnedTaxAmount),
  };
};

const createReturn = async (tx, sale, { userId, items, refundMethod, reason }, resolveCashSessionId) => {
  assertCompleted(sale);
  const lines = items.map((line) => priceLine(sale, line));
  const method = refundMethod === 'ORIGINAL' ? sale.paymentMethod : 'CASH';
  const cashSessionId = await resolveCashSessionId(tx, method);
  const sum = (key) => round2(lines.reduce((acc, line) => acc + line[key], 0));

  const saleReturn = await tx.saleReturn.create({
    data: {
      companyId: sale.companyId,
      saleId: sale.id,
      createdById: userId,
      cashSessionId,
      refundMethod: method,
      total: sum('amount'),
      taxTotal: sum('taxAmount'),
      reason: reason || null,
      items: { create: lines.map(({ item, quantity, amount, taxAmount }) => ({ saleItemId: item.id, quantity, amount, taxAmount })) },
    },
    include: { items: true },
  });

  for (const { item, quantity } of lines) {
    await restock(tx, sale, userId, item, quantity, `Devolución ${saleReturn.id} venta ${sale.id}`);
  }
  return saleReturn;
};

module.exports = { voidSale, createReturn };
