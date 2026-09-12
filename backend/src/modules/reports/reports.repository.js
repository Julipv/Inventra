// src/modules/reports/reports.repository.js
// Consultas agregadas para el modulo de reportes.

const prisma = require('../../core/database/prisma');

const SALES_BY_DAY_SELECT = {
  createdAt: true,
  total: true,
  subtotal: true,
  paymentMethod: true,
};

const salesByDay = (companyId, { from, to }) =>
  prisma.sale.findMany({
    where: {
      companyId,
      status: 'COMPLETED',
      createdAt: { gte: from, lte: to },
    },
    select: SALES_BY_DAY_SELECT,
    orderBy: { createdAt: 'asc' },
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

module.exports = { salesByDay, topProducts, inventoryValue, lowStock };
