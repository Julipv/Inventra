// src/modules/companies/companies.controller.js
// Controladores HTTP para administrar la empresa local.

const companiesService = require('./companies.service');

const createCompany = async (req, res, next) => {
  try {
    // Devuelve el id que debe usarse como company_id en usuarios, productos e inventario.
    const company = await companiesService.createCompany(req.body);

    res.status(201).json({
      status: 'success',
      data: company,
    });
  } catch (error) {
    next(error);
  }
};

const getAllCompanies = async (req, res, next) => {
  try {
    const companies = await companiesService.getAllCompanies();

    res.json({
      status: 'success',
      data: companies,
    });
  } catch (error) {
    next(error);
  }
};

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
  createCompany,
  getAllCompanies,
  getCurrentCompany,
  updateCurrentCompany,
};
