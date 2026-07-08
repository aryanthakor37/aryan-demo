const express = require('express');
const router = express.Router();
const exportController = require('../controllers/exportController');
const verifyJWT = require('../middleware/authMiddleware');
const verifyAdmin = require('../middleware/adminMiddleware');

// Secure all export functions with Admin permissions
router.use(verifyJWT, verifyAdmin);

router.get('/activities', exportController.exportActivities);
router.get('/threats', exportController.exportThreats);
router.get('/users', exportController.exportUsers);

module.exports = router;
