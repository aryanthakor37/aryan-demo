const Share = require('../models/Share');
const File = require('../models/File');
const ApiError = require('../utils/ApiError');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const socketManager = require('../socket/socketManager');

class ShareService {
  /**
   * Generates a unique share token.
   */
  _generateToken() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Creates a shareable link for a file.
   */
  async createShareLink(fileId, ownerId, { isPublic = true, password = null, expiresInDays = null }) {
    const file = await File.findOne({ _id: fileId, owner: ownerId });
    if (!file) {
      throw new ApiError(404, 'File not found for sharing.');
    }

    let hashedPassword = null;
    if (password && password.trim() !== '') {
      hashedPassword = await bcrypt.hash(password, 10);
      isPublic = false; // Force private if password protected
    }

    let expiresAt = null;
    if (expiresInDays && !isNaN(expiresInDays)) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(expiresInDays));
    }

    const shareToken = this._generateToken();

    const share = await Share.create({
      fileId: file._id,
      ownerId: ownerId,
      shareToken,
      isPublic,
      password: hashedPassword,
      expiresAt,
    });

    return {
      shareToken: share.shareToken,
      isPublic: share.isPublic,
      expiresAt: share.expiresAt,
      shareUrl: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/shared/${share.shareToken}`
    };
  }

  /**
   * Accesses a shared file.
   */
  async accessSharedFile(shareToken, password = null) {
    const share = await Share.findOne({ shareToken }).select('+password').populate('fileId');
    if (!share) {
      throw new ApiError(404, 'Share link is invalid or has expired.');
    }

    // Defensive application-level verification of link lifespan boundaries
    if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
      throw new ApiError(410, 'Share link is invalid or has expired.');
    }

    if (!share.fileId) {
      throw new ApiError(404, 'The shared file has been permanently deleted or is no longer available.');
    }

    if (!share.isPublic) {
      if (!password) {
        throw new ApiError(401, 'This file is password protected. Password required.');
      }
      const isMatch = await bcrypt.compare(password, share.password);
      if (!isMatch) {
        throw new ApiError(401, 'Incorrect password.');
      }
    }

    // Increment downloads/access count
    share.downloadsCount += 1;
    await share.save();

    // Notify the file owner that their shared file was accessed
    try {
      await socketManager.notifyUser(
        share.ownerId,
        '🔗 Shared Document Accessed',
        `Your shared document "${share.fileId.name}" was accessed/downloaded.`,
        'info',
        '/files'
      );
    } catch (notifErr) {
      console.warn('ShareService: Failed to notify file owner:', notifErr.message);
    }

    return share.fileId;
  }

  /**
   * Retrieves all active share links for a user.
   */
  async getMyShares(ownerId) {
    return await Share.find({ ownerId }).populate('fileId', 'name size mimeType').sort({ createdAt: -1 });
  }

  /**
   * Revokes a share link manually.
   */
  async revokeShare(shareId, ownerId) {
    const share = await Share.findOneAndDelete({ _id: shareId, ownerId });
    if (!share) {
      throw new ApiError(404, 'Share link not found.');
    }
    return true;
  }
}

module.exports = new ShareService();
