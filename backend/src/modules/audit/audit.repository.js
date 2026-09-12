// src/modules/audit/audit.repository.js
// Acceso a datos del modulo de auditoria.
// Combina varias tablas (movimientos, ventas, aprobaciones) para presentar un log unificado.

const prisma = require('../../core/database/prisma');

const recentActivity = async (companyId, { limit = 100 } = {}) => {
  const [movements, sales] = await Promise.all([
    prisma.inventoryMovement.findMany({
      where: { companyId },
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
    },
  }));

  return [...movementEvents, ...saleEvents]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
};

module.exports = { recentActivity };
