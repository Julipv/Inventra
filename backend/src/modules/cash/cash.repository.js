const prisma = require('../../core/database/prisma');

const findOpen = (tx, companyId, userId) =>
  tx.cashSession.findFirst({ where: { companyId, userId, status: 'OPEN' } });

const findById = (tx, companyId, id) => tx.cashSession.findFirst({ where: { companyId, id } });

const create = (tx, data) => tx.cashSession.create({ data });

const close = (tx, id, data) =>
  tx.cashSession.update({ where: { id }, data: { ...data, status: 'CLOSED', closedAt: new Date() } });

const salesByMethod = (tx, cashSessionId) =>
  tx.sale.groupBy({
    by: ['paymentMethod'],
    where: { cashSessionId, status: 'COMPLETED' },
    _count: true,
    _sum: { total: true, taxTotal: true },
  });

const refundsByMethod = (tx, cashSessionId) =>
  tx.saleReturn.groupBy({ by: ['refundMethod'], where: { cashSessionId }, _sum: { total: true } });

const list = async (companyId, { status, limit, cursor }) => {
  const rows = await prisma.cashSession.findMany({
    where: { companyId, status },
    include: { user: { select: { id: true, name: true } } },
    orderBy: [{ openedAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[limit - 1].id : null };
};

const paymentsByMethod = (tx, cashSessionId) =>
  tx.customerPayment.groupBy({ by: ['method'], where: { cashSessionId }, _sum: { amount: true } });

module.exports = { findOpen, findById, create, close, salesByMethod, refundsByMethod, paymentsByMethod, list };
