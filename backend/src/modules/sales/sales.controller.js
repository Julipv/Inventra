const salesService = require('./sales.service');

const createSale = async (req, res, next) => {
  try {
    const sale = await salesService.createSale({
      ...req.body,
      companyId: req.user.companyId,
    }, req.user.id);

    res.status(201).json({
      status: 'success',
      data: sale,
    });
  } catch (error) {
    next(error);
  }
};

const getSales = async (req, res, next) => {
  try {
    const sales = await salesService.getSales(req.user.companyId, req.query);
    res.json({
      status: 'success',
      data: sales,
    });
  } catch (error) {
    next(error);
  }
};

const getSaleById = async (req, res, next) => {
  try {
    const sale = await salesService.getSaleById(req.user.companyId, req.params.id);
    res.json({
      status: 'success',
      data: sale,
    });
  } catch (error) {
    next(error);
  }
};

const voidSale = async (req, res, next) => {
  try {
    const sale = await salesService.voidSale(req.user, req.params.id, req.body);
    res.json({ status: 'success', data: sale });
  } catch (error) {
    next(error);
  }
};

const createReturn = async (req, res, next) => {
  try {
    const saleReturn = await salesService.createReturn(req.user, req.params.id, req.body);
    res.status(201).json({ status: 'success', data: saleReturn });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSale,
  getSales,
  getSaleById,
  voidSale,
  createReturn,
};
