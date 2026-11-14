// src/modules/reports/reports.service.js

const prisma = require('../../core/database/prisma');
const repository = require('./reports.repository');
const AppError = require('../../core/errors/AppError');

const parseRange = (query) => {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from
    ? new Date(query.from)
    : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new AppError('Parametros from/to invalidos', 400);
  }
  return { from, to };
};

const dayKey = (date, timeZone = process.env.REPORT_TZ || 'America/Bogota') =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);

const salesByDay = async (companyId, query) => {
  const { from, to } = parseRange(query);
  const rows = await repository.salesByDay(companyId, { from, to });
  const map = new Map();
  for (const r of rows) {
    const day = dayKey(r.createdAt);
    const acc = map.get(day) || { day, total: 0, count: 0 };
    acc.total += Number(r.total);
    acc.count += 1;
    map.set(day, acc);
  }
  return Array.from(map.values()).sort((a, b) => a.day.localeCompare(b.day));
};

const topProducts = async (companyId, query) => {
  const { from, to } = parseRange(query);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const rows = await repository.topProducts(companyId, { from, to, limit });
  const ids = rows.map((r) => r.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, companyId },
    select: { id: true, name: true, code: true, unit: true },
  });
  const lookup = new Map(products.map((p) => [p.id, p]));
  return rows.map((r) => ({
    productId: r.productId,
    name: lookup.get(r.productId)?.name || 'Desconocido',
    code: lookup.get(r.productId)?.code || '',
    unit: lookup.get(r.productId)?.unit || 'UNIT',
    quantity: Number(r._sum.quantity || 0),
    revenue: Number(r._sum.lineTotal || 0),
  }));
};

const inventorySummary = async (companyId) => {
  const [val] = await repository.inventoryValue(companyId);
  const stock = await prisma.inventoryStock.findMany({
    where: { companyId, product: { isActive: true } },
    include: {
      product: { select: { name: true, code: true, price: true } },
    },
  });
  return {
    totalSkus: val?.totalSkus || 0,
    outOfStock: val?.outOfStock || 0,
    totalValue: Number(val?.totalValue || 0),
    items: stock.map((s) => ({
      productId: s.productId,
      name: s.product.name,
      code: s.product.code,
      quantity: Number(s.quantity),
      price: Number(s.product.price),
      value: Number(s.product.price) * Number(s.quantity),
    })),
  };
};

const lowStockReport = async (companyId, threshold) => {
  const t = Math.max(0, Number(threshold) || 5);
  return repository.lowStock(companyId, t);
};

module.exports = { dayKey, salesByDay, topProducts, inventorySummary, lowStockReport };
