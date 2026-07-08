const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const https = require('https');
const ApiError = require('../utils/ApiError');
const cloudService = require('./cloudService');

/**
 * Storage Layer Service Abstraction.
 * Routes physical operations to either Local Disk or Cloud (S3-Ready/Cloudinary).
 */
class StorageService {
  constructor() {
    // Determine the active storage provider from environment variables
    // Defaults to 'local' if not specified
    this.provider = process.env.STORAGE_PROVIDER || 'local';
  }

  /**
   * Uploads or saves a file to the active storage provider.
   */
  async saveFile(localFilePath, originalName) {
    if (this.provider === 'cloud') {
      return await cloudService.uploadFile(localFilePath);
    }
    // Local storage logic (assuming file is already in place by multer/encryption)
    return { secureUrl: localFilePath, publicId: null };
  }

  /**
   * Unlinks a file from the active storage provider.
   * @param {string} filePath - Local path or cloud public ID
   */
  async deleteFile(filePath) {
    if (this.provider === 'cloud' && !filePath.startsWith('/') && !filePath.includes('\\')) {
      // Assuming cloud public IDs don't look like local absolute paths
      await cloudService.deleteFile(filePath);
      return;
    }

    try {
      await fs.unlink(filePath);
    } catch (err) {
      console.warn(`STORAGE_WARNING: Target not found on disk during unlink: ${filePath}`);
    }
  }

  /**
   * Duplicates a file in the active storage provider.
   */
  async copyFile(sourcePath, originalName) {
    if (this.provider === 'cloud' && !sourcePath.startsWith('/') && !sourcePath.includes('\\')) {
      const newPublicId = `${sourcePath}-copy-${Date.now()}`;
      const result = await cloudService.renameFile(sourcePath, newPublicId);
      // We are just simulating a copy via rename, or in S3 it would be copyObject
      return result.publicId; 
    }

    try {
      const parentDir = path.dirname(sourcePath);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const duplicateName = `${uniqueSuffix}-${originalName}`;
      const destinationPath = path.join(parentDir, duplicateName);

      await fs.copyFile(sourcePath, destinationPath);
      return destinationPath;
    } catch (err) {
      throw new ApiError(500, `Storage Failure: Copier transaction rejected: ${err.message}`);
    }
  }

  /**
   * Downloads a remote file from cloud url to a local destination path.
   * Uses Node.js native https module to stream and write payload block segments.
   */
  downloadCloudFile(url, destinationPath) {
    return new Promise((resolve, reject) => {
      const fileStream = fsSync.createWriteStream(destinationPath);
      https.get(url, (response) => {
        if (response.statusCode !== 200) {
          fileStream.close();
          reject(new ApiError(500, `Cloud Storage Download Failure: HTTP Status Code ${response.statusCode}`));
          return;
        }
        response.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close();
          resolve(destinationPath);
        });
      }).on('error', (err) => {
        fileStream.close();
        fsSync.unlink(destinationPath, () => {});
        reject(new ApiError(500, `Cloud Storage Connection Error: ${err.message}`));
      });
    });
  }
}

module.exports = new StorageService();
