const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const verifyJWT = require('../middleware/authMiddleware');

// All settings operations require user authentication
router.use(verifyJWT);

// Preferences
router.get('/', settingsController.getSettings);
router.patch('/preferences', settingsController.updatePreferences);
router.post('/password', settingsController.changePassword);

// Sessions
router.get('/sessions', settingsController.getSessions);
router.delete('/sessions/:sessionId', settingsController.revokeSession);

module.exports = router;
