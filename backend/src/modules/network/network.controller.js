const networkService = require('./network.service');

const registerNode = async (req, res, next) => {
  try {
    const node = await networkService.registerNode({
      companyId: req.user.companyId,
      ...req.body,
    });

    res.status(201).json({ status: 'success', data: node });
  } catch (error) {
    next(error);
  }
};

const listNodes = async (req, res, next) => {
  try {
    const nodes = await networkService.listNodes(req.user.companyId);
    res.json({ status: 'success', data: nodes });
  } catch (error) {
    next(error);
  }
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
    // El nodo puede reportar su propio estado (X-Node-Token) o un admin/supervisor puede
    // actualizarlo manualmente desde el panel (sesión de usuario).
    const companyId = req.node ? req.node.companyId : req.user.companyId;
    const node = await networkService.heartbeatNode(companyId, req.params.nodeId, req.body?.status, req.body?.metadata);
    res.json({ status: 'success', data: node });
  } catch (error) {
    next(error);
  }
};

const queueSyncEvent = async (req, res, next) => {
  try {
    const entry = await networkService.queueSyncEvent({
      companyId: req.user.companyId,
      ...req.body,
    });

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
    const operations = req.body.operations || [];

    const result = await networkService.submitSyncOperations(companyId, nodeId, operations);

    res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerNode,
  listNodes,
  rotateNodeToken,
  heartbeatNode,
  queueSyncEvent,
  listPendingSyncQueue,
  processSyncQueue,
  submitSyncOperations,
};
