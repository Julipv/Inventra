// Combina varias tablas (movimientos, ventas, aprobaciones) para presentar un log unificado.

const prisma = require('../../core/database/prisma');

const recentActivity = async (companyId, { limit = 100 } = {}) => {
  const [movements, sales] = await Promise.all([
    // Las salidas por venta se muestran dentro de su venta, no como filas sueltas.
    prisma.inventoryMovement.findMany({
      where: { companyId, type: { not: 'SALE' } },
      include: {
        product: { select: { name: true, code: true } },
        createdBy: { select: { id: true, name: true, role: true } },
        approvedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.sale.findMany({
      where: { companyId },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        customer: { select: { id: true, name: true } },
        _count: { select: { items: true } },
        movements: {
          where: { type: 'SALE' },
          select: { quantity: true, product: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
  ]);

  const movementEvents = movements.map((m) => ({
    id: m.id,
    type: 'INVENTORY_MOVEMENT',
    action: m.type,
    status: m.status,
    at: m.createdAt,
    user: m.createdBy,
    reviewedBy: m.approvedBy,
    details: {
      productId: m.productId,
      productName: m.product?.name,
      productCode: m.product?.code,
      quantity: Number(m.quantity),
      unitPrice: m.unitPrice != null ? Number(m.unitPrice) : null,
      notes: m.notes,
    },
  }));

  const saleEvents = sales.map((s) => ({
    id: s.id,
    type: 'SALE',
    action: 'CREATE',
    status: s.status,
    at: s.createdAt,
    user: s.createdBy,
    details: {
      customerId: s.customerId,
      customerName: s.customer?.name,
      paymentMethod: s.paymentMethod,
      total: Number(s.total),
      itemsCount: s._count.items,
      idempotencyKey: s.idempotencyKey,
      items: s.movements.map((m) => ({ productName: m.product?.name ?? '—', quantity: Number(m.quantity) })),
    },
  }));

  return [...movementEvents, ...saleEvents]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
};

module.exports = { recentActivity };
