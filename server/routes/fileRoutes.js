const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const fileController = require('../controllers/fileController');
const verifyJWT = require('../middleware/authMiddleware');
const { uploadSingle, uploadMultiple } = require('../middleware/uploadMiddleware');

// Stricter rate limiter for cryptographic operations (key rotation, integrity checks)
const cryptoOpsLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes window
  max: 30, // Limit each IP to 30 crypto operations per 5 minutes
  message: {
    success: false,
    message: 'Too many cryptographic operations dispatched. Cooldown active for 5 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Secure all file endpoints with authentication verification guards
router.use(verifyJWT);

// File management coordinates routes declarations
router.post('/upload', uploadSingle, fileController.uploadFile);
router.post('/upload-multiple', uploadMultiple, fileController.uploadMultipleFiles);
router.get('/download/:id', fileController.downloadFile);
router.put('/rename/:id', fileController.renameFile);
router.put('/move/:id', fileController.moveFile);
router.post('/copy/:id', fileController.copyFile);
router.put('/trash/:id', fileController.trashFile);
router.put('/restore/:id', fileController.restoreFile);
router.put('/favorite/:id', fileController.toggleFavorite);
router.get('/', fileController.listFiles);
router.get('/verify-integrity/:id', cryptoOpsLimiter, fileController.verifyFileIntegrity);
router.post('/rotate-key/:id', cryptoOpsLimiter, fileController.rotateFileKey);
router.delete('/:id', fileController.deleteFilePermanently);

module.exports = router;
