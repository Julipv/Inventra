const prisma = require('../../core/database/prisma');

const createNode = async ({ companyId, name, role, endpoint, syncMode, status, metadata }) => {
  return prisma.node.create({
    data: {
      companyId,
      name,
      role,
      endpoint,
      syncMode,
      status,
      metadata,
    },
  });
};

const listNodes = async (companyId) => {
  return prisma.node.findMany({
    where: { companyId },
    orderBy: { createdAt: 'asc' },
  });
};

const findNodeById = async (companyId, nodeId) => {
  return prisma.node.findFirst({
    where: { companyId, id: nodeId },
  });
};

const findNodeByTokenHash = async (tokenHash) => {
  return prisma.node.findUnique({
    where: { tokenHash },
  });
};

const setNodeToken = async (nodeId, tokenHash) => {
  return prisma.node.update({
    where: { id: nodeId },
    data: {
      tokenHash,
      tokenLastRotatedAt: new Date(),
    },
  });
};

const updateNodeStatus = async (companyId, nodeId, status, metadata = {}) => {
  return prisma.node.update({
    where: { id: nodeId },
    data: {
      companyId,
      status,
      metadata,
      lastSeenAt: new Date(),
    },
  });
};

const enqueueSyncEvent = async ({ companyId, nodeId, eventType, entityType, entityId, payload }) => {
  return prisma.syncQueueEntry.create({
    data: {
      companyId,
      nodeId,
      eventType,
      entityType,
      entityId,
      payload,
    },
  });
};

const listPendingSyncQueue = async (companyId) => {
  return prisma.syncQueueEntry.findMany({
    where: { companyId, status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
  });
};

const markSyncEntryProcessed = async (entryId) => {
  return prisma.syncQueueEntry.update({
    where: { id: entryId },
    data: {
      status: 'COMPLETED',
      processedAt: new Date(),
    },
  });
};

const markSyncEntryFailed = async (entryId, errorMessage) => {
  return prisma.syncQueueEntry.update({
    where: { id: entryId },
    data: {
      status: 'FAILED',
      attempts: { increment: 1 },
      lastError: errorMessage,
      updatedAt: new Date(),
    },
  });
};

module.exports = {
  createNode,
  listNodes,
  findNodeById,
  findNodeByTokenHash,
  setNodeToken,
  updateNodeStatus,
  enqueueSyncEvent,
  listPendingSyncQueue,
  markSyncEntryProcessed,
  markSyncEntryFailed,
};
