const prisma = require('../../core/database/prisma');
const repository = require('./reports.repository');
const AppError = require('../../core/errors/AppError');
const { round2 } = require('../sales/sales.validators');

const IVA_START = new Date('2026-11-15T00:00:00-05:00');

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
  const range = parseRange(query);
  const [sales, returns] = await Promise.all([
    repository.salesByDay(companyId, range),
    repository.returnsInRange(companyId, range),
  ]);
  const map = new Map();
  const bucket = (date) => {
    const day = dayKey(date);
    if (!map.has(day)) map.set(day, { day, gross: 0, returns: 0, count: 0 });
    return map.get(day);
  };
  for (const sale of sales) {
    const row = bucket(sale.createdAt);
    row.gross += Number(sale.total);
    row.count += 1;
  }
  for (const ret of returns) bucket(ret.createdAt).returns += Number(ret.total);
  return Array.from(map.values())
    .map((row) => ({ ...row, gross: round2(row.gross), returns: round2(row.returns), net: round2(row.gross - row.returns) }))
    .sort((a, b) => a.day.localeCompare(b.day));
};

const taxSummary = async (companyId, query) => {
  const range = parseRange(query);
  const [groups, returns, historicWithoutTax] = await Promise.all([
    repository.taxByRate(companyId, range),
    repository.returnsInRange(companyId, range),
    repository.countSalesBefore(companyId, range, IVA_START),
  ]);
  const rows = groups.map((g) => ({
    rate: g.taxRate,
    base: Number(g._sum.baseAmount),
    tax: Number(g._sum.taxAmount),
    total: Number(g._sum.lineTotal),
  }));
  const sum = (items, key) => round2(items.reduce((acc, item) => acc + Number(item[key]), 0));
  const returned = { total: sum(returns, 'total'), tax: sum(returns, 'taxTotal') };
  returned.base = round2(returned.total - returned.tax);
  const gross = { base: sum(rows, 'base'), tax: sum(rows, 'tax'), total: sum(rows, 'total') };
  return {
    rows,
    returns: returned,
    net: {
      base: round2(gross.base - returned.base),
      tax: round2(gross.tax - returned.tax),
      total: round2(gross.total - returned.total),
    },
    historicWithoutTax,
  };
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

module.exports = { IVA_START, dayKey, salesByDay, taxSummary, topProducts, inventorySummary, lowStockReport };
