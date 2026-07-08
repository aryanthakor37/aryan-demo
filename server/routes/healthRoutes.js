const express = require('express');
const router = express.Router();
const { checkHealth } = require('../controllers/healthController');

// GET /api/v1/health - Trigger system diagnostics check
router.get('/', checkHealth);

module.exports = router;
