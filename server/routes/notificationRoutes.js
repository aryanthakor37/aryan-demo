const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const verifyJWT = require('../middleware/authMiddleware');

router.use(verifyJWT);

router.get('/', notificationController.getMyNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/read/:id', notificationController.markAsRead);

module.exports = router;
