const AppError = require('../../core/errors/AppError');
const networkRepository = require('./network.repository');
const usersRepository = require('../users/users.repository');
const { generateNodeToken, hashNodeToken } = require('../../core/security/nodeTokens');

// Codigos de AppError que representan un conflicto de datos que requiere revision (no un
// error de payload malformado). Se usan para clasificar cada resultado de submitSyncOperations.
const CONFLICT_CODES = new Set([
  'INSUFFICIENT_STOCK',
  'SYNC_PENDING',
  'INVALID_USER',
  'INVALID_CUSTOMER',
  'INVALID_PRODUCT',
  'FORBIDDEN_ROLE',
]);

const sanitizeNode = (node) => {
  if (!node) return node;
  const { tokenHash, ...safeNode } = node;
  return safeNode;
};

const registerNode = async ({ companyId, name, role, endpoint, syncMode, status, metadata }) => {
  if (!companyId || !name || !role) {
    throw new AppError('La empresa, el nombre y el rol del nodo son obligatorios', 400);
  }

  const node = await networkRepository.createNode({
    companyId,
    name: name.trim(),
    role,
    endpoint: endpoint || null,
    syncMode: syncMode || 'BOTH',
    status: status || 'OFFLINE',
    metadata: metadata || {},
  });

  const { token, tokenHash } = generateNodeToken();
  const updatedNode = await networkRepository.setNodeToken(node.id, tokenHash);

  // El token en texto plano solo se muestra una vez, en la respuesta de este registro.
  return { ...sanitizeNode(updatedNode), token };
};

const rotateNodeToken = async (companyId, nodeId) => {
  const node = await networkRepository.findNodeById(companyId, nodeId);
  if (!node) {
    throw new AppError('El nodo solicitado no existe', 404);
  }

  const { token, tokenHash } = generateNodeToken();
  const updatedNode = await networkRepository.setNodeToken(nodeId, tokenHash);

  return { ...sanitizeNode(updatedNode), token };
};

const authenticateNode = async (token) => {
  const node = await networkRepository.findNodeByTokenHash(hashNodeToken(token));

  if (!node) {
    throw new AppError('Token de nodo inválido', 401);
  }

  return sanitizeNode(node);
};

const listNodes = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  const nodes = await networkRepository.listNodes(companyId);
  return nodes.map(sanitizeNode);
};

const heartbeatNode = async (companyId, nodeId, status, metadata) => {
  const node = await networkRepository.findNodeById(companyId, nodeId);
  if (!node) {
    throw new AppError('El nodo solicitado no existe', 404);
  }

  const updatedNode = await networkRepository.updateNodeStatus(companyId, nodeId, status || node.status, metadata || node.metadata || {});
  return sanitizeNode(updatedNode);
};

const queueSyncEvent = async ({ companyId, nodeId, eventType, entityType, entityId, payload }) => {
  if (!companyId || !eventType || !entityType || !entityId) {
    throw new AppError('Faltan datos para registrar la sincronización', 400);
  }

  return networkRepository.enqueueSyncEvent({
    companyId,
    nodeId: nodeId || null,
    eventType,
    entityType,
    entityId,
    payload: payload || {},
  });
};

const listPendingSyncQueue = async (companyId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  return networkRepository.listPendingSyncQueue(companyId);
};

const processSyncQueue = async (companyId, nodeId) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  const entries = await networkRepository.listPendingSyncQueue(companyId);

  const relevantEntries = nodeId
    ? entries.filter((entry) => !entry.nodeId || entry.nodeId === nodeId)
    : entries;

  for (const entry of relevantEntries) {
    try {
      await networkRepository.markSyncEntryProcessed(entry.id);
    } catch (error) {
      await networkRepository.markSyncEntryFailed(entry.id, error.message);
    }
  }

  return relevantEntries;
};

const classifySyncError = (error) => {
  const code = error.code || null;

  if (code && CONFLICT_CODES.has(code)) {
    return { status: 'CONFLICT', code };
  }

  if (error.statusCode === 409) {
    return { status: 'CONFLICT', code };
  }

  if (error.statusCode === 404) {
    return { status: 'CONFLICT', code };
  }

  return { status: 'ERROR', code };
};

const resolveOperationUserId = (op, data) => {
  return op.user || op.userId || (data && data.userId) || (data && data.createdById) || null;
};

const submitSyncOperations = async (companyId, nodeId, operations = []) => {
  if (!companyId) {
    throw new AppError('El identificador de la empresa es obligatorio', 400);
  }

  const salesService = require('../sales/sales.service');
  const results = [];

  for (const op of operations) {
    const { idempotencyKey, type, data = {} } = op;
    const effectiveIdempotencyKey = idempotencyKey || data.idempotencyKey || null;

    if (type !== 'SALE') {
      results.push({
        idempotencyKey: effectiveIdempotencyKey,
        status: 'SKIPPED',
        code: null,
        reason: 'Tipo de operación no soportado',
        details: { type },
        result: null,
      });
      continue;
    }

    try {
      const operationUserId = resolveOperationUserId(op, data);

      if (!operationUserId) {
        throw new AppError('El usuario que registra la operación es obligatorio', 400, 'MISSING_USER');
      }

      const user = await usersRepository.findUserByIdAndCompany({ id: operationUserId, companyId });
      if (!user || !user.isActive) {
        throw new AppError('El usuario de la operación no existe o no pertenece a la empresa indicada', 404, 'INVALID_USER');
      }

      if (!salesService.SALE_CREATE_ROLES.includes(user.role)) {
        throw new AppError('El usuario de la operación no tiene permisos para registrar ventas', 403, 'FORBIDDEN_ROLE');
      }

      const payload = {
        companyId,
        idempotency_key: effectiveIdempotencyKey,
        customer_id: data.customerId || data.customer_id || null,
        payment_method: data.paymentMethod || data.payment_method || 'CASH',
        notes: data.notes || null,
        subtotal: data.subtotal || null,
        total: data.total || null,
        paid_amount: data.paidAmount || data.paid_amount || null,
        change_amount: data.changeAmount || data.change_amount || null,
        items: data.items || [],
      };

      const sale = await salesService.createSale(payload, operationUserId, { skipSyncGate: true });

      results.push({
        idempotencyKey: effectiveIdempotencyKey,
        status: 'OK',
        code: null,
        reason: null,
        details: null,
        result: sale,
      });
    } catch (error) {
      const { status, code } = classifySyncError(error);
      results.push({
        idempotencyKey: effectiveIdempotencyKey,
        status,
        code,
        reason: error.message,
        details: { statusCode: error.statusCode || 500, entityType: 'SALE' },
        result: null,
      });
    }
  }

  const summary = results.reduce(
    (acc, entry) => {
      acc.processed += 1;
      if (entry.status === 'OK') acc.ok += 1;
      else if (entry.status === 'CONFLICT') acc.conflicts += 1;
      else if (entry.status === 'SKIPPED') acc.skipped += 1;
      else acc.errors += 1;
      return acc;
    },
    { processed: 0, ok: 0, conflicts: 0, errors: 0, skipped: 0 }
  );

  return { ...summary, results };
};

module.exports = {
  registerNode,
  rotateNodeToken,
  authenticateNode,
  listNodes,
  heartbeatNode,
  queueSyncEvent,
  listPendingSyncQueue,
  processSyncQueue,
  submitSyncOperations,
};
