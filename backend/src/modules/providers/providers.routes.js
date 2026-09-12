// src/modules/providers/providers.routes.js

const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../core/middlewares/authenticate');
const controller = require('./providers.controller');

router.use(requireAuth);

router.get('/', controller.list);
router.post('/', controller.create);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
