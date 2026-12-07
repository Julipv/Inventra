const companiesService = require('./companies.service');

const getCurrentCompany = async (req, res, next) => {
  try {
    const company = await companiesService.getCompany(req.user.companyId);

    res.json({
      status: 'success',
      data: company,
    });
  } catch (error) {
    next(error);
  }
};

const getPolicy = async (req, res, next) => {
  try {
    const { requireMovementApproval } = await companiesService.getCompany(req.user.companyId);
    res.json({ status: 'success', data: { requireMovementApproval } });
  } catch (error) {
    next(error);
  }
};

const getReceiptHeader = async (req, res, next) => {
  try {
    const { name, nit, address, phone, ivaResponsible, logo } = await companiesService.getCompany(req.user.companyId);

    res.json({
      status: 'success',
      data: { name, nit, address, phone, ivaResponsible, logo },
    });
  } catch (error) {
    next(error);
  }
};

const updateCurrentCompany = async (req, res, next) => {
  try {
    const company = await companiesService.updateCompany(req.user.companyId, req.body);

    res.json({
      status: 'success',
      data: company,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCurrentCompany,
  getReceiptHeader,
  getPolicy,
  updateCurrentCompany,
};
