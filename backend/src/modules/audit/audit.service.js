const repository = require('./audit.repository');

const getRecent = async (companyId, query) => {
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 100));
  return repository.recentActivity(companyId, { limit });
};

module.exports = { getRecent };
