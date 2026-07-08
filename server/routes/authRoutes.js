const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const verifyJWT = require('../middleware/authMiddleware');
const {
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validatePasswordUpdate,
  validatePasswordReset,
} = require('../validators/authValidator');

// Public route definitions
router.post('/register', validateRegister, authController.register);
router.post('/login', validateLogin, authController.login);
router.post('/refresh-token', authController.refresh);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', validatePasswordReset, authController.resetPassword);
router.post('/verify-email/:token', authController.verifyEmail);
router.post('/simulate', authController.simulate);

// Protected route definitions (authenticator session verification checks enforced)
router.use(verifyJWT);

router.post('/logout', authController.logout);
router.get('/me', authController.me);
router.put('/profile', validateProfileUpdate, authController.updateProfile);
router.post('/change-password', validatePasswordUpdate, authController.changePassword);

module.exports = router;
