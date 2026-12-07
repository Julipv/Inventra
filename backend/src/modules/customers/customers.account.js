// Cuenta de un cliente con ventas a crédito (fiado): lo que debe es lo fiado, menos lo devuelto
// a la cuenta y menos los abonos.
const { round2 } = require('../sales/sales.validators');

const creditSalesWhere = (companyId, customerId) => ({
  companyId,
  status: 'COMPLETED',
  paymentMethod: 'CREDIT',
  ...(customerId ? { customerId } : { customerId: { not: null } }),
});

// Saldos de todos los clientes de la empresa (o de uno), en tres consultas agregadas.
const balances = async (tx, companyId, customerId) => {
  const [sales, returns, payments] = await Promise.all([
    tx.sale.groupBy({ by: ['customerId'], where: creditSalesWhere(companyId, customerId), _sum: { total: true } }),
    tx.saleReturn.findMany({
      where: { companyId, refundMethod: 'CREDIT', sale: creditSalesWhere(companyId, customerId) },
      select: { total: true, sale: { select: { customerId: true } } },
    }),
    tx.customerPayment.groupBy({
      by: ['customerId'],
      where: { companyId, ...(customerId ? { customerId } : {}) },
      _sum: { amount: true },
    }),
  ]);
  const map = new Map();
  const add = (id, amount) => map.set(id, round2((map.get(id) ?? 0) + amount));
  for (const row of sales) add(row.customerId, Number(row._sum.total ?? 0));
  for (const row of returns) add(row.sale.customerId, -Number(row.total));
  for (const row of payments) add(row.customerId, -Number(row._sum.amount ?? 0));
  return map;
};

const balanceOf = async (tx, companyId, customerId) => (await balances(tx, companyId, customerId)).get(customerId) ?? 0;

module.exports = { balances, balanceOf, creditSalesWhere };
