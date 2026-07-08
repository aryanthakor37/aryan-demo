const shareService = require('../services/shareService');
const activityService = require('../services/activityService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const fileService = require('../services/fileService');
const fs = require('fs').promises;

class ShareController {
  /**
   * POST /api/v1/share/generate/:fileId
   */
  generateLink = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const ownerId = req.user._id;
    const { isPublic, password, expiresInDays } = req.body;

    const result = await shareService.createShareLink(fileId, ownerId, {
      isPublic,
      password,
      expiresInDays
    });

    await activityService.logActivity({
      userId: ownerId,
      action: 'SHARE',
      description: `Generated secure share link for file ID ${fileId}`,
      req
    });

    res.status(201).json(new ApiResponse(201, result, 'Share link generated successfully. QR code ready via frontend payload.'));
  });

  /**
   * GET /api/v1/share/access/:shareToken
   * POST /api/v1/share/access/:shareToken (if password protected)
   */
  accessLink = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { password } = req.body;

    const file = await shareService.accessSharedFile(shareToken, password);

    await activityService.logActivity({
      userId: file.owner,
      action: 'SHARE',
      description: `Shared file "${file.name}" accessed by visitor`,
      req
    });

    // This endpoint can return file metadata, or trigger a download.
    // For simplicity, we return file metadata, and frontend can hit a download endpoint.
    // Or we could directly stream it if we decrypt it.
    res.status(200).json(new ApiResponse(200, {
      id: file._id,
      name: file.name,
      size: file.size,
      mimeType: file.mimeType,
      message: 'Access granted. Ready for download.'
    }, 'File accessed successfully.'));
  });

  /**
   * GET /api/v1/share/download/:shareToken
   */
  downloadSharedFile = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    // We expect the password as a query param or header for download
    const password = req.query.password || req.headers['x-share-password'];

    const file = await shareService.accessSharedFile(shareToken, password);
    
    // Decrypt the file to a temp stream (using fileService logic from Phase 4)
    // We bypass owner checks inside fileService by passing file._id and its actual ownerId.
    const { name, path: filePath, mimeType } = await fileService.getFileForDownload(file._id, file.owner);

    await activityService.logActivity({
      userId: file.owner,
      action: 'DOWNLOAD',
      description: `Shared file "${file.name}" downloaded by visitor`,
      req
    });

    res.setHeader('Content-Type', mimeType);
    res.download(filePath, name, async (err) => {
      try {
        await fs.unlink(filePath);
      } catch (unlinkErr) {
        console.error(`Cleanup Warning: Failed to erase temp shared file.`, unlinkErr);
      }
      if (err && !res.headersSent) {
        res.status(500).json(new ApiResponse(500, null, 'Error downloading shared file.'));
      }
    });
  });

  /**
   * GET /api/v1/share/my-shares
   */
  getMyShares = asyncHandler(async (req, res) => {
    const ownerId = req.user._id;
    const shares = await shareService.getMyShares(ownerId);
    res.status(200).json(new ApiResponse(200, shares, 'Active shares retrieved.'));
  });

  /**
   * DELETE /api/v1/share/revoke/:shareId
   */
  revokeShare = asyncHandler(async (req, res) => {
    const { shareId } = req.params;
    const ownerId = req.user._id;
    await shareService.revokeShare(shareId, ownerId);
    res.status(200).json(new ApiResponse(200, null, 'Share link revoked.'));
  });
}

module.exports = new ShareController();
