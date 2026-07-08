const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');
const verifyJWT = require('../middleware/authMiddleware');

// Public/Shared access endpoints (no JWT needed, but may need password)
router.post('/access/:shareToken', shareController.accessLink);
router.get('/download/:shareToken', shareController.downloadSharedFile);

// Secure endpoints for link creators (requires JWT)
router.use(verifyJWT);
router.post('/generate/:fileId', shareController.generateLink);
router.get('/my-shares', shareController.getMyShares);
router.delete('/revoke/:shareId', shareController.revokeShare);

module.exports = router;
