// src/modules/providers/providers.controller.js

const service = require('./providers.service');

const list = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.listProviders(req.user.companyId) });
  } catch (e) { next(e); }
};

const create = async (req, res, next) => {
  try {
    res.status(201).json({ status: 'success', data: await service.createProvider(req.user.companyId, req.body) });
  } catch (e) { next(e); }
};

const update = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.updateProvider(req.user.companyId, req.params.id, req.body) });
  } catch (e) { next(e); }
};

const remove = async (req, res, next) => {
  try {
    await service.deleteProvider(req.user.companyId, req.params.id);
    res.status(204).json({ status: 'success' });
  } catch (e) { next(e); }
};

module.exports = { list, create, update, remove };
