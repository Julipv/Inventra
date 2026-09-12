// src/modules/counts/counts.controller.js

const service = require('./counts.service');

const list = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.listCounts(req.user.companyId) });
  } catch (e) { next(e); }
};

const get = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.getCount(req.user.companyId, req.params.id) });
  } catch (e) { next(e); }
};

const create = async (req, res, next) => {
  try {
    const c = await service.createCount(req.user.companyId, req.user.id, req.body);
    res.status(201).json({ status: 'success', data: c });
  } catch (e) { next(e); }
};

const approve = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.approveCount(req.user.companyId, req.params.id, req.user.id) });
  } catch (e) { next(e); }
};

const reject = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.rejectCount(req.user.companyId, req.params.id, req.user.id, req.body?.reason) });
  } catch (e) { next(e); }
};

module.exports = { list, get, create, approve, reject };
