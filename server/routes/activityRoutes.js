const express = require('express');
const router = express.Router();
const activityController = require('../controllers/activityController');
const verifyJWT = require('../middleware/authMiddleware');
const verifyAdmin = require('../middleware/adminMiddleware');

// Secure all endpoints
router.use(verifyJWT);

router.get('/me', activityController.getMyActivity);

// Admin restricted routes
router.get('/global', verifyAdmin, activityController.getGlobalActivity);

module.exports = router;
