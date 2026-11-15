const prisma = require('../../core/database/prisma');

const completedInRange = (companyId, { from, to }) => ({
  companyId,
  status: 'COMPLETED',
  createdAt: { gte: from, lte: to },
});

const salesByDay = (companyId, { from, to }) =>
  prisma.sale.findMany({
    where: completedInRange(companyId, { from, to }),
    select: { createdAt: true, total: true },
    orderBy: { createdAt: 'asc' },
  });

const returnsInRange = (companyId, { from, to }) =>
  prisma.saleReturn.findMany({
    where: { companyId, createdAt: { gte: from, lte: to } },
    select: { createdAt: true, total: true, taxTotal: true },
  });

const taxByRate = (companyId, { from, to }) =>
  prisma.saleItem.groupBy({
    by: ['taxRate'],
    where: { sale: completedInRange(companyId, { from, to }) },
    _sum: { baseAmount: true, taxAmount: true, lineTotal: true },
    orderBy: { taxRate: 'asc' },
  });

const countHistoricSales = (companyId, range) =>
  prisma.sale.count({
    where: {
      ...completedInRange(companyId, range),
      items: { none: { OR: [{ taxRate: { not: 0 } }, { baseAmount: { not: 0 } }] } },
    },
  });

const topProducts = (companyId, { from, to, limit = 10 }) =>
  prisma.saleItem.groupBy({
    by: ['productId'],
    where: {
      sale: {
        companyId,
        status: 'COMPLETED',
        createdAt: { gte: from, lte: to },
      },
    },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { lineTotal: 'desc' } },
    take: limit,
  });

const inventoryValue = (companyId) =>
  prisma.$queryRaw`
    SELECT COALESCE(SUM(p."price" * s."quantity"), 0)::float AS "totalValue",
           COUNT(*) FILTER (WHERE s."quantity" <= 0)::int AS "outOfStock",
           COUNT(*)::int AS "totalSkus"
    FROM "InventoryStock" s
    JOIN "Product" p ON p."id" = s."productId" AND p."companyId" = s."companyId"
    WHERE s."companyId" = ${companyId}
      AND p."isActive" = true
  `;

const lowStock = (companyId, threshold = 5) =>
  prisma.$queryRaw`
    SELECT p."id",
           p."name",
           p."code",
           p."unit",
           COALESCE(s."quantity", 0)::float AS "quantity"
    FROM "Product" p
    LEFT JOIN "InventoryStock" s
      ON s."productId" = p."id" AND s."companyId" = p."companyId"
    WHERE p."companyId" = ${companyId}
      AND p."isActive" = true
      AND COALESCE(s."quantity", 0) <= ${threshold}
    ORDER BY "quantity" ASC
    LIMIT 50
  `;

module.exports = { salesByDay, returnsInRange, taxByRate, countHistoricSales, topProducts, inventoryValue, lowStock };
