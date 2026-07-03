// src/modules/auth/auth.routes.js

const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');

router.post('/register', authController.register);

module.exports = router;