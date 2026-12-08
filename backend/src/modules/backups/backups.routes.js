const express = require('express');
const { requireAuth, requireRoles } = require('../../core/middlewares/authenticate');
const { ROLES, MANAGER_ROLES } = require('../../shared/constants/roles.constants');
const service = require('./backups.service');

const router = express.Router();

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    res.status(status).json({ status: 'success', data: await fn(req) });
  } catch (error) {
    next(error);
  }
};

// El aviso al iniciar sesión también lo ven los supervisores.
router.get('/status', requireAuth, requireRoles(...MANAGER_ROLES), handle(() => service.status()));

// Respaldar y restaurar toca toda la información del negocio: solo administradores.
router.use(requireAuth, requireRoles(ROLES.ADMIN));

router.get('/', handle(() => service.list()));
router.get('/settings', handle(() => service.getSettings()));
router.put('/settings', handle((req) => service.saveSettings(req.body)));
router.post('/', handle(() => service.create(), 201));
router.post('/:name/restore', handle((req) => service.restore(req.params.name)));

module.exports = router;
