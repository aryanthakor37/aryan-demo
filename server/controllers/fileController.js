const fileService = require('../services/fileService');
const activityService = require('../services/activityService');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const socketManager = require('../socket/socketManager');
const fs = require('fs').promises;

/**
 * Controller Layer for Files.
 * Routes HTTP parameters to the File Service layer.
 */
class FileController {
  /**
   * POST /api/v1/files/upload
   */
  uploadFile = asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Security Warning: No file stream detected in payload.');
    }

    const { folderId, name } = req.body;
    const ownerId = req.user._id;

    // Use custom display name if provided, otherwise default to original filename
    const displayName = name || req.file.originalname;

    const file = await fileService.createFileRecord(
      displayName,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      req.file.path,
      folderId,
      ownerId
    );

    socketManager.logServerAction(
      'FILE_UPLOAD',
      `File "${file.name}" uploaded successfully. Scan status: ${file.threatStatus.toUpperCase()}`,
      file.threatStatus === 'infected' ? 'danger' : 'info'
    );

    await activityService.logActivity({
      userId: ownerId,
      action: 'UPLOAD',
      description: `Uploaded encrypted file "${file.name}"`,
      req
    });

    res
      .status(201)
      .json(new ApiResponse(201, file, 'File uploaded and logged successfully.'));
  });

  /**
   * POST /api/v1/files/upload-multiple
   */
  uploadMultipleFiles = asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      throw new ApiError(400, 'Security Warning: No file streams detected in payload.');
    }

    const { folderId } = req.body;
    const ownerId = req.user._id;

    const files = await fileService.createMultipleFilesRecords(
      req.files,
      folderId,
      ownerId
    );

    await activityService.logActivity({
      userId: ownerId,
      action: 'UPLOAD',
      description: `Uploaded ${files.length} files in batch`,
      req
    });

    res
      .status(201)
      .json(new ApiResponse(201, files, 'All file payloads uploaded successfully.'));
  });

  /**
   * GET /api/v1/files/download/:id
   */
  downloadFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const { name, path: filePath, mimeType } = await fileService.getFileForDownload(
      id,
      ownerId
    );

    await activityService.logActivity({
      userId: ownerId,
      action: 'DOWNLOAD',
      description: `Downloaded and decrypted file "${name}"`,
      req
    });

    socketManager.logServerAction(
      'FILE_DOWNLOAD',
      `AES-256 decryption pipeline completed for "${name}"`,
      'info'
    );

    // Set correct headers and stream binary back to user
    res.setHeader('Content-Type', mimeType);
    res.download(filePath, name, async (err) => {
      try {
        await fs.unlink(filePath);
      } catch (unlinkErr) {
        console.error(`Cleanup Warning: Failed to erase temporary decrypted file ${filePath}:`, unlinkErr);
      }
      if (err) {
        if (!res.headersSent) {
          res.status(500).json(new ApiResponse(500, null, 'Error downloading file.'));
        }
      }
    });
  });

  /**
   * DELETE /api/v1/files/:id
   */
  deleteFilePermanently = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    await fileService.deleteFilePermanently(id, ownerId);

    await activityService.logActivity({
      userId: ownerId,
      action: 'DELETE',
      description: `Permanently deleted file record`,
      req
    });

    res
      .status(200)
      .json(new ApiResponse(200, null, 'File resource unlinked permanently from database and disk.'));
  });

  /**
   * PUT /api/v1/files/rename/:id
   */
  renameFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    const ownerId = req.user._id;

    if (!name) {
      throw new ApiError(400, 'Payload parameter [name] is required.');
    }

    const updatedFile = await fileService.renameFile(id, name, ownerId);

    await activityService.logActivity({
      userId: ownerId,
      action: 'RENAME',
      description: `Renamed file to "${name}"`,
      req
    });

    res
      .status(200)
      .json(new ApiResponse(200, updatedFile, 'File display name modified successfully.'));
  });

  /**
   * PUT /api/v1/files/move/:id
   */
  moveFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { folderId } = req.body;
    const ownerId = req.user._id;

    const updatedFile = await fileService.moveFile(id, folderId, ownerId);

    res
      .status(200)
      .json(new ApiResponse(200, updatedFile, 'File relocated successfully.'));
  });

  /**
   * POST /api/v1/files/copy/:id
   */
  copyFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const copiedFile = await fileService.copyFile(id, ownerId);

    res
      .status(201)
      .json(new ApiResponse(201, copiedFile, 'File duplicate copy established successfully.'));
  });

  /**
   * PUT /api/v1/files/trash/:id
   */
  trashFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const updatedFile = await fileService.trashFile(id, ownerId);

    socketManager.logServerAction(
      'FILE_TRASH',
      `File "${updatedFile.name}" moved to system quarantine trash`,
      'warning'
    );

    res
      .status(200)
      .json(new ApiResponse(200, updatedFile, 'File moved to system trash logs.'));
  });

  /**
   * PUT /api/v1/files/restore/:id
   */
  restoreFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const restoredFile = await fileService.restoreFile(id, ownerId);

    socketManager.logServerAction(
      'FILE_RESTORE',
      `File "${restoredFile.name}" restored from quarantine trash`,
      'success'
    );

    res
      .status(200)
      .json(new ApiResponse(200, restoredFile, 'File restored to active directory tier.'));
  });

  /**
   * PUT /api/v1/files/favorite/:id
   */
  toggleFavorite = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const updatedFile = await fileService.toggleFavorite(id, ownerId);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          updatedFile,
          updatedFile.isFavorite
            ? 'File marked as system favorite.'
            : 'File removed from system favorites.'
        )
      );
  });

  /**
   * GET /api/v1/files
   */
  listFiles = asyncHandler(async (req, res) => {
    const ownerId = req.user._id;
    const {
      folderId,
      isFavorite,
      isTrashed,
      search,
      mimeType,
      sortBy,
      sortOrder,
      page,
      limit,
    } = req.query;

    const result = await fileService.listFiles(ownerId, {
      folderId,
      isFavorite,
      isTrashed,
      search,
      mimeType,
      sortBy,
      sortOrder,
      page,
      limit,
    });

    res
      .status(200)
      .json(new ApiResponse(200, result, 'Files logs indexed and retrieved successfully.'));
  });

  /**
   * GET /api/v1/files/verify-integrity/:id
   */
  verifyFileIntegrity = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const result = await fileService.verifyFileIntegrity(id, ownerId);

    res
      .status(200)
      .json(
        new ApiResponse(
          200,
          result,
          result.verified
            ? 'Cryptographic integrity checks resolved. Zero tampering detected.'
            : 'Warning: File integrity mismatch detected! File might be corrupted or modified.'
        )
      );
  });

  /**
   * POST /api/v1/files/rotate-key/:id
   */
  rotateFileKey = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    const result = await fileService.rotateFileKey(id, ownerId);

    socketManager.logServerAction(
      'KEY_ROTATION',
      `Cryptographic re-enveloping key rotation triggered successfully for file ID: ${id}`,
      'warning'
    );

    await activityService.logActivity({
      userId: ownerId,
      action: 'OTHER',
      description: `Rotated AES-256 symmetric envelope keys for file "${result.file?.name || id}"`,
      req,
    });

    res
      .status(200)
      .json(new ApiResponse(200, result, 'File cryptographic key rotated successfully.'));
  });
}

module.exports = new FileController();
