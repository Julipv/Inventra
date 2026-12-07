const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const prisma = require('../../core/database/prisma');
const { runSerializable } = require('../../core/database/serializable');
const { MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const { PAYMENT_METHODS, round2 } = require('../sales/sales.validators');
const repository = require('./cash.repository');
const { openSchema, closeSchema, listQuerySchema } = require('./cash.validators');

const sumRefunds = async (tx, cashSessionId) => {
  const rows = await repository.refundsByMethod(tx, cashSessionId);
  const sum = (matches) => round2(rows.filter(matches).reduce((acc, row) => acc + Number(row._sum.total), 0));
  return { cash: sum((row) => row.refundMethod === 'CASH'), other: sum((row) => row.refundMethod !== 'CASH') };
};

const loadSession = async (tx, user, id) => {
  const session = await repository.findById(tx, user.companyId, id);
  if (!session) throw new AppError('Caja no encontrada', 404, 'CASH_SESSION_NOT_FOUND');
  if (session.userId !== user.id && !MANAGER_ROLES.includes(user.role)) {
    throw new AppError('No tienes permisos sobre esta caja', 403, 'FORBIDDEN_ROLE');
  }
  return session;
};

const buildSummary = async (tx, session) => {
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((method) => [method, { count: 0, total: 0 }]));
  let taxTotal = 0;
  for (const row of await repository.salesByMethod(tx, session.id)) {
    byMethod[row.paymentMethod] = { count: row._count, total: Number(row._sum.total) };
    taxTotal += Number(row._sum.taxTotal);
  }
  const methods = Object.values(byMethod);
  const { cash: refundsCash, other: refundsOther } = await sumRefunds(tx, session.id);
  const payments = await repository.paymentsByMethod(tx, session.id);
  const sumPayments = (matches) =>
    round2(payments.filter(matches).reduce((acc, row) => acc + Number(row._sum.amount ?? 0), 0));
  const creditPaymentsCash = sumPayments((row) => row.method === 'CASH');
  const creditPaymentsOther = sumPayments((row) => row.method !== 'CASH');

  return {
    session,
    byMethod,
    salesCount: methods.reduce((acc, { count }) => acc + count, 0),
    salesTotal: round2(methods.reduce((acc, { total }) => acc + total, 0)),
    taxTotal: round2(taxTotal),
    refundsCash,
    refundsOther,
    creditPaymentsCash,
    creditPaymentsOther,
    expectedCash: round2(Number(session.openingAmount) + byMethod.CASH.total + creditPaymentsCash - refundsCash),
  };
};

const openSession = ({ companyId, id: userId }, body) => {
  const { openingAmount, notes } = validate(openSchema, body);
  return runSerializable(async (tx) => {
    if (await repository.findOpen(tx, companyId, userId)) {
      throw new AppError('Ya tienes una caja abierta', 409, 'CASH_SESSION_OPEN');
    }
    return repository.create(tx, { companyId, userId, openingAmount, notes });
  });
};

const findOpenSession = (tx, { companyId, userId }) => repository.findOpen(tx, companyId, userId);

const requireOpenSession = async (tx, actor, message = 'Abre la caja antes de vender') => {
  const session = await findOpenSession(tx, actor);
  if (!session) throw new AppError(message, 409, 'CASH_SESSION_REQUIRED');
  return session;
};

const getCurrent = ({ companyId, id }) => repository.findOpen(prisma, companyId, id);

const getSummary = async (user, id) => buildSummary(prisma, await loadSession(prisma, user, id));

const closeSession = (user, id, body) => {
  const { countedCash, notes } = validate(closeSchema, body);
  return runSerializable(async (tx) => {
    const session = await loadSession(tx, user, id);
    if (session.status === 'CLOSED') throw new AppError('La caja ya está cerrada', 409, 'CASH_SESSION_CLOSED');
    const { expectedCash } = await buildSummary(tx, session);
    return repository.close(tx, id, {
      closedById: user.id,
      countedCash,
      expectedCash,
      difference: round2(countedCash - expectedCash),
      notes: [session.notes, notes].filter(Boolean).join(' | ') || null,
    });
  });
};

const listSessions = (companyId, query) => repository.list(companyId, validate(listQuerySchema, query));

module.exports = { openSession, findOpenSession, requireOpenSession, getCurrent, getSummary, closeSession, listSessions };
