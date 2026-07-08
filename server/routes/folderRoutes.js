const express = require('express');
const router = express.Router();
const folderController = require('../controllers/folderController');
const verifyJWT = require('../middleware/authMiddleware');

// Secure all directory endpoints with authentication verification guards
router.use(verifyJWT);

// Folder coordinates routes declarations
router.post('/', folderController.createFolder);
router.get('/', folderController.listFolders);
router.put('/:id', folderController.renameFolder);
router.delete('/:id', folderController.deleteFolder);

module.exports = router;
