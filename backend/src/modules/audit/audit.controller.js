// src/modules/audit/audit.controller.js

const service = require('./audit.service');

const recent = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.getRecent(req.user.companyId, req.query) });
  } catch (e) { next(e); }
};

module.exports = { recent };
