const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const verifyJWT = require('../middleware/authMiddleware');
const verifyAdmin = require('../middleware/adminMiddleware');

// Force all admin routes through double verification
router.use(verifyJWT, verifyAdmin);

// User Management
router.get('/users', adminController.getAllUsers);
router.patch('/users/:id/role', adminController.updateUserRole);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.delete('/users/:id', adminController.deleteUser);

// File Management
router.get('/files', adminController.getGlobalFiles);
router.delete('/files/:id', adminController.deleteGlobalFile);

module.exports = router;
