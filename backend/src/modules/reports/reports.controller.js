const service = require('./reports.service');

const salesByDay = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.salesByDay(req.user.companyId, req.query) });
  } catch (e) { next(e); }
};

const taxSummary = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.taxSummary(req.user.companyId, req.query) });
  } catch (e) { next(e); }
};

const topProducts = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.topProducts(req.user.companyId, req.query) });
  } catch (e) { next(e); }
};

const inventorySummary = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.inventorySummary(req.user.companyId) });
  } catch (e) { next(e); }
};

const lowStock = async (req, res, next) => {
  try {
    res.json({ status: 'success', data: await service.lowStockReport(req.user.companyId, req.query.threshold) });
  } catch (e) { next(e); }
};

module.exports = { salesByDay, taxSummary, topProducts, inventorySummary, lowStock };
