const mailService = require('./mail.service');

const handle = (run, status = 200) => async (req, res, next) => {
  try {
    res.status(status).json({ status: 'success', data: await run(req) });
  } catch (e) {
    next(e);
  }
};

module.exports = {
  status: handle((req) => mailService.getStatus(req.user.companyId)),
  getSettings: handle((req) => mailService.getSettings(req.user.companyId)),
  saveSettings: handle((req) => mailService.saveSettings(req.user.companyId, req.body)),
  sendTest: handle((req) => mailService.sendTest(req.user.companyId, req.body)),
  sendReceipt: handle((req) => mailService.sendReceipt(req.user.companyId, req.body, req.user)),
};
