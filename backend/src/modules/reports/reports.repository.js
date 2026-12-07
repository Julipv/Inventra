const prisma = require('../../core/database/prisma');

const completedInRange = (companyId, { from, to }) => ({
  companyId,
  status: 'COMPLETED',
  createdAt: { gte: from, lte: to },
});

// shortcut: a genuinely free 0 % sale also matches; the D3 migration defaults are indistinguishable.
const withoutTaxBreakdown = {
  items: { none: { OR: [{ taxRate: { not: 0 } }, { baseAmount: { not: 0 } }] } },
};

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
    where: { sale: { ...completedInRange(companyId, { from, to }), NOT: withoutTaxBreakdown } },
    _sum: { baseAmount: true, taxAmount: true, lineTotal: true },
    orderBy: { taxRate: 'asc' },
  });

const historicSales = (companyId, range) =>
  prisma.sale.aggregate({
    where: { ...completedInRange(companyId, range), ...withoutTaxBreakdown },
    _count: true,
    _sum: { total: true },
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
    _sum: { quantity: true, lineTotal: true, baseAmount: true },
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
           COALESCE(s."quantity", 0)::float AS "quantity",
           COALESCE(p."minStock", ${threshold})::float AS "minStock"
    FROM "Product" p
    LEFT JOIN "InventoryStock" s
      ON s."productId" = p."id" AND s."companyId" = p."companyId"
    WHERE p."companyId" = ${companyId}
      AND p."isActive" = true
      AND COALESCE(s."quantity", 0) <= COALESCE(p."minStock", ${threshold})
    ORDER BY "quantity" ASC
    LIMIT 50
  `;

module.exports = { salesByDay, returnsInRange, taxByRate, historicSales, topProducts, inventoryValue, lowStock };
