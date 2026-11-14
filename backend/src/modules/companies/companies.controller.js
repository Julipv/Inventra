// src/modules/companies/companies.controller.js
// Controladores HTTP para administrar la empresa local.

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
  updateCurrentCompany,
};
