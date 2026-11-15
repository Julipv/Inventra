const service = require('./cash.service');

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    res.status(status).json({ status: 'success', data: await fn(req) });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  open: handle((req) => service.openSession(req.user, req.body), 201),
  current: handle((req) => service.getCurrent(req.user)),
  summary: handle((req) => service.getSummary(req.user, req.params.id)),
  close: handle((req) => service.closeSession(req.user, req.params.id, req.body)),
  list: handle((req) => service.listSessions(req.user.companyId, req.query)),
};
