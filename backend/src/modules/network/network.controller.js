const { z } = require('zod');
const AppError = require('../../core/errors/AppError');
const validate = require('../../core/validation/validate');
const networkService = require('./network.service');

const heartbeatSchema = z.object({
  status: z.enum(['ONLINE', 'OFFLINE', 'PAUSED']).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const registerNode = async (req, res, next) => {
  try {
    const node = await networkService.registerNode(req.user.companyId, req.body);

    res.status(201).json({ status: 'success', data: node });
  } catch (error) {
    next(error);
  }
};

const respond = (status, run) => async (req, res, next) => {
  try {
    res.status(status).json({ status: 'success', data: await run(req) });
  } catch (error) {
    next(error);
  }
};

const createPairingCode = respond(201, (req) => networkService.createPairingCode(req.user.companyId));
const pairNode = respond(201, (req) => networkService.pairNode(req.body));
const proveIdentity = respond(200, (req) => networkService.proveIdentity(req.body));

const listDiscrepancies = respond(200, (req) => networkService.listDiscrepancies(req.user.companyId));
const resolveDiscrepancy = respond(200, (req) => networkService.resolveDiscrepancy(req.user.companyId, req.params.id, req.user.id));

const listNodes = async (req, res, next) => {
  try {
    const nodes = await networkService.listNodes(req.user.companyId);
    res.json({ status: 'success', data: nodes });
  } catch (error) {
    next(error);
  }
};

const getSelfNode = (req, res) => {
  res.json({ status: 'success', data: req.node });
};

const rotateNodeToken = async (req, res, next) => {
  try {
    const node = await networkService.rotateNodeToken(req.user.companyId, req.params.nodeId);
    res.json({ status: 'success', data: node });
  } catch (error) {
    next(error);
  }
};

const heartbeatNode = async (req, res, next) => {
  try {
    const { status, metadata } = validate(heartbeatSchema, req.body ?? {});

    if (req.node && req.node.id !== req.params.nodeId) {
      throw new AppError('Un nodo solo puede reportar su propio estado', 403, 'NODE_MISMATCH');
    }

    // Solo un admin/supervisor puede pausar un nodo; el propio nodo no.
    const reportedStatus = req.node && status === 'PAUSED' ? undefined : status;
    const companyId = req.node ? req.node.companyId : req.user.companyId;
    const node = await networkService.heartbeatNode(companyId, req.params.nodeId, reportedStatus, metadata);
    res.json({ status: 'success', data: node });
  } catch (error) {
    next(error);
  }
};

const queueSyncEvent = async (req, res, next) => {
  try {
    const entry = await networkService.queueSyncEvent({ ...req.body, companyId: req.user.companyId });

    res.status(201).json({ status: 'success', data: entry });
  } catch (error) {
    next(error);
  }
};

const listPendingSyncQueue = async (req, res, next) => {
  try {
    const entries = await networkService.listPendingSyncQueue(req.user.companyId);
    res.json({ status: 'success', data: entries });
  } catch (error) {
    next(error);
  }
};

const processSyncQueue = async (req, res, next) => {
  try {
    const result = await networkService.processSyncQueue(req.user.companyId, req.params.nodeId || null);
    res.json({ status: 'success', data: result });
  } catch (error) {
    next(error);
  }
};

const submitSyncOperations = async (req, res, next) => {
  try {
    // Un nodo autenticado por token solo puede enviar operaciones a nombre de sí mismo;
    // se ignora cualquier nodeId enviado en el cuerpo para evitar suplantación.
    const companyId = req.node ? req.node.companyId : req.user.companyId;
    const nodeId = req.node ? req.node.id : (req.body.nodeId || null);
    const result = await networkService.submitSyncOperations(companyId, nodeId, req.body.operations);

    res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listDiscrepancies,
  resolveDiscrepancy,
  createPairingCode,
  pairNode,
  proveIdentity,
  registerNode,
  listNodes,
  getSelfNode,
  rotateNodeToken,
  heartbeatNode,
  queueSyncEvent,
  listPendingSyncQueue,
  processSyncQueue,
  submitSyncOperations,
};
