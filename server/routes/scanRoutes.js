const express = require('express');
const router = express.Router();
const scanController = require('../controllers/scanController');
const verifyJWT = require('../middleware/authMiddleware');

// Secure all scan endpoints with authentication verification guards
router.use(verifyJWT);

// Scan coordinates routes declarations
router.post('/analyze/:fileId', scanController.triggerScan);
router.get('/history', scanController.getScanHistory);
router.get('/:scanId', scanController.getScanDetails);

module.exports = router;
