const cloudinary = require('cloudinary').v2;
const fs = require('fs').promises;
const ApiError = require('../utils/ApiError');

// Configure Cloudinary with environment variables
// It expects CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Cloud Storage Service Interface
 * Designed to act as an S3-ready / Cloudinary bridge.
 */
class CloudService {
  /**
   * Uploads a file to the cloud bucket.
   * @param {string} localFilePath - Path to the local temp file
   * @param {string} cloudFolder - The destination folder in the cloud
   * @returns {Promise<Object>} The cloud storage asset coordinates
   */
  async uploadFile(localFilePath, cloudFolder = 'ai_cyber_vault') {
    try {
      const result = await cloudinary.uploader.upload(localFilePath, {
        folder: cloudFolder,
        resource_type: 'auto', // Automatically detect image, video, raw, etc.
      });

      return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        format: result.format,
        bytes: result.bytes,
      };
    } catch (err) {
      throw new ApiError(500, `Cloud upload failed: ${err.message}`);
    }
  }

  /**
   * Deletes a file from the cloud bucket using its public ID.
   * @param {string} publicId - The cloud asset identifier
   */
  async deleteFile(publicId) {
    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result;
    } catch (err) {
      console.warn(`CLOUD_WARNING: Failed to delete asset [${publicId}]. ${err.message}`);
    }
  }

  /**
   * Renames/Moves a file within the cloud bucket.
   * @param {string} fromPublicId - Current asset ID
   * @param {string} toPublicId - New asset ID
   */
  async renameFile(fromPublicId, toPublicId) {
    try {
      const result = await cloudinary.uploader.rename(fromPublicId, toPublicId);
      return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
      };
    } catch (err) {
      throw new ApiError(500, `Cloud rename failed: ${err.message}`);
    }
  }

  /**
   * Generates a public URL for sharing.
   */
  getPublicUrl(publicId) {
    return cloudinary.url(publicId, { secure: true });
  }

  /**
   * Generates a time-limited private/signed URL.
   */
  getPrivateUrl(publicId) {
    // Cloudinary supports signed URLs. In S3, this would be getSignedUrl.
    return cloudinary.url(publicId, {
      secure: true,
      sign_url: true,
      type: 'authenticated', // Requires signed access
    });
  }

  /**
   * Retrieves overall storage usage from the cloud account.
   */
  async getStorageUsage() {
    try {
      // Note: Cloudinary Admin API requires specific permissions.
      const result = await cloudinary.api.usage();
      return {
        usedBytes: result.usage.storage,
        limitBytes: result.limits.storage,
      };
    } catch (err) {
      console.warn('CLOUD_WARNING: Unable to fetch cloud storage usage metrics.');
      return { usedBytes: 0, limitBytes: 0 };
    }
  }

  /**
   * Synchronizes a local folder structure to the cloud (Mock/Placeholder for S3 sync behavior).
   */
  async syncFolder(localFolder, cloudFolder) {
    console.log(`[CloudService] Syncing local folder ${localFolder} to ${cloudFolder}`);
    // Implement recursive read and upload logic if needed.
    return true;
  }
}

module.exports = new CloudService();
