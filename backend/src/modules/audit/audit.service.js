// src/modules/audit/audit.service.js

const repository = require('./audit.repository');
const AppError = require('../../core/errors/AppError');

const getRecent = async (companyId, query) => {
  if (!companyId) throw new AppError('companyId requerido', 400);
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 100));
  return repository.recentActivity(companyId, { limit });
};

module.exports = { getRecent };
