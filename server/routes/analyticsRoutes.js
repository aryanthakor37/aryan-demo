const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const verifyJWT = require('../middleware/authMiddleware');
const verifyAdmin = require('../middleware/adminMiddleware');

// Analytics data is considered sensitive and admin-level.
router.use(verifyJWT, verifyAdmin);

router.get('/stats', analyticsController.getGlobalStats);
router.get('/trends', analyticsController.getActivityTrends);
router.get('/threats', analyticsController.getThreatAnalysis);

module.exports = router;
