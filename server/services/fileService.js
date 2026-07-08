const File = require('../models/File');
const Folder = require('../models/Folder');
const storageService = require('./storageService');
const hashUtility = require('../utils/hashUtility');
const securityUtility = require('../utils/securityUtility');
const encryptionService = require('./encryptionService');
const ApiError = require('../utils/ApiError');
const path = require('path');

/**
 * Service Layer for File Management.
 * Encapsulates Mongoose queries and database updates.
 */
class FileService {
  /**
   * Helper to verify folder coordinates and ownership.
   */
  async _verifyFolderOwnership(folderId, ownerId) {
    if (!folderId) return; // Root directory is always authorized
    const folder = await Folder.findOne({ _id: folderId, owner: ownerId });
    if (!folder) {
      throw new ApiError(404, 'Destination directory path details not found.');
    }
  }

  /**
   * Private helper to perform threat scanning before encryption and cloud upload.
   */
  async _preScanAndUploadFile(tempPath, name, mimeType, size, folderId, ownerId) {
    // 1. Compute unencrypted file hash for integrity checks
    const hash = await hashUtility.generateFileHash(tempPath);

    // 2. Perform AI Threat Scan on unencrypted file BEFORE encryption and cloud save
    const scannerService = require('./scannerService');
    const analysis = scannerService._simulateAnalysis(mimeType, name);
    const isInfected = analysis.level === 'Critical';

    // 3. Generate symmetric key and IV coordinates
    const fileKeyHex = securityUtility.generateSymmetricKey();
    const ivHex = securityUtility.generateIV();
    const encryptedKeyPayload = securityUtility.encryptFileKey(fileKeyHex);

    // 4. Encrypt file locally first
    const parentDir = path.dirname(tempPath);
    const uniqueName = `enc-${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const encryptedPath = path.join(parentDir, uniqueName);
    
    await encryptionService.encryptFile(tempPath, encryptedPath, fileKeyHex, ivHex);

    // 5. Erase original unencrypted file
    await storageService.deleteFile(tempPath);

    // 6. Save to cloud only if the file is NOT infected
    let finalPath = encryptedPath;
    let cloudPublicId = null;

    if (storageService.provider === 'cloud' && !isInfected) {
      const uploadResult = await storageService.saveFile(encryptedPath, name);
      finalPath = uploadResult.secureUrl;
      cloudPublicId = uploadResult.publicId;
      await storageService.deleteFile(encryptedPath);
    }

    // 7. Create database File Record with threat scan telemetry already populated
    const file = await File.create({
      name,
      originalName: name,
      mimeType,
      size,
      path: finalPath,
      cloudPublicId,
      folderId: folderId || null,
      owner: ownerId,
      encryptionKey: encryptedKeyPayload,
      initializationVector: ivHex,
      fileHash: hash,
      threatScore: analysis.score,
      threatStatus: isInfected ? 'infected' : (analysis.level === 'Medium' ? 'suspicious' : 'clean'),
      isTrashed: isInfected,
      trashedAt: isInfected ? new Date() : null
    });

    // 8. Register Scan & Threat reports
    const Scan = require('../models/Scan');
    const Threat = require('../models/Threat');
    const duplicateCount = await File.countDocuments({ fileHash: hash }) - 1;
    const finalDuplicateCount = Math.max(0, duplicateCount);

    const scan = await Scan.create({
      fileId: file._id,
      ownerId,
      fileHash: hash,
      threatScore: analysis.score,
      riskLevel: analysis.level,
      duplicatesFound: finalDuplicateCount,
      metadata: {
        size,
        mimeType,
        extension: path.extname(name),
      },
    });

    if (analysis.score > 0) {
      await Threat.create({
        scanId: scan._id,
        fileId: file._id,
        signatureMatch: analysis.signatureMatch,
        heuristicResult: analysis.heuristicResult,
        aiAnalysis: analysis.aiAnalysis,
        severity: analysis.level,
      });
    }

    // 9. Dispatch real-time websocket status notifications to user & admin
    const socketManager = require('../socket/socketManager');
    try {
      const type = analysis.level === 'Critical' ? 'THREAT_FOUND' : analysis.level === 'Medium' ? 'SYSTEM_ALERT' : 'UPLOAD_SUCCESS';
      const title = analysis.level === 'Critical' ? '⚠️ Critical Threat Isolated' : analysis.level === 'Medium' ? '⚠️ Suspicious File Warning' : '🛡️ File Scan Complete';
      const message = analysis.level === 'Critical'
        ? `The file "${file.name}" was flagged as malware and quarantined.`
        : analysis.level === 'Medium'
        ? `The file "${file.name}" has scripting capabilities and requires manual review.`
        : `The file "${file.name}" has been scanned and verified clean.`;

      await socketManager.notifyUser(ownerId, title, message, type, '/dashboard');

      if (analysis.level === 'Critical') {
        await socketManager.notifyAdmins(
          '🚨 Security Alarm: Threat Isolated',
          `User ${ownerId} uploaded infected file "${file.name}". Threat score: ${analysis.score}%`,
          'ADMIN_ALERT',
          '/admin'
        );
      }
    } catch (notifErr) {
      console.error('FileService: Failed to dispatch scan alerts:', notifErr.message);
    }

    return file;
  }

  /**
   * Maps single file upload attributes to database model.
   */
  async createFileRecord(name, originalName, mimeType, size, tempPath, folderId, ownerId) {
    await this._verifyFolderOwnership(folderId, ownerId);
    return await this._preScanAndUploadFile(tempPath, name, mimeType, size, folderId, ownerId);
  }

  /**
   * Maps multiple files uploads attributes.
   */
  async createMultipleFilesRecords(multerFiles, folderId, ownerId) {
    await this._verifyFolderOwnership(folderId, ownerId);

    const records = [];
    for (const f of multerFiles) {
      const record = await this._preScanAndUploadFile(f.path, f.originalname, f.mimetype, f.size, folderId, ownerId);
      records.push(record);
    }
    return records;
  }

  async getFileForDownload(fileId, ownerId) {
    // Select secure encryption columns explicitly
    const file = await File.findOne({ _id: fileId, owner: ownerId })
      .select('+encryptionKey +initializationVector');

    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    if (file.isTrashed) {
      throw new ApiError(400, 'Security Exception: Cannot download elements inside trash quarantine.');
    }

    // Decrypt file-specific key using master envelope key
    const fileKeyHex = securityUtility.decryptFileKey(file.encryptionKey);

    const uploadsDir = path.join(__dirname, '../uploads');
    let localEncryptedPath = file.path;
    let isTempCloudFile = false;

    // Download encrypted payload if it's on cloud
    if (file.path.startsWith('http')) {
      const tempDownloadPath = path.join(uploadsDir, `download-temp-dl-${Date.now()}`);
      await storageService.downloadCloudFile(file.path, tempDownloadPath);
      localEncryptedPath = tempDownloadPath;
      isTempCloudFile = true;
    }

    // Prepare temporary decrypted file path
    const decryptedName = `dec-${file._id}-${file.name}`;
    const decryptedPath = path.join(uploadsDir, decryptedName);

    try {
      // Decrypt streaming to temporary target
      await encryptionService.decryptFile(localEncryptedPath, decryptedPath, fileKeyHex, file.initializationVector);

      // Clean up temporary downloaded encrypted cloud file if applicable
      if (isTempCloudFile) {
        await storageService.deleteFile(localEncryptedPath);
      }

      return {
        name: file.name,
        path: decryptedPath,
        mimeType: file.mimeType,
      };
    } catch (err) {
      if (isTempCloudFile) {
        try { await storageService.deleteFile(localEncryptedPath); } catch (_) {}
      }
      try { await storageService.deleteFile(decryptedPath); } catch (_) {}
      throw new ApiError(500, `Cryptographic Decryption Pipeline Failed: ${err.message}`);
    }
  }

  /**
   * Deletes database entries and physical files permanently.
   */
  async deleteFilePermanently(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId });
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }

    // Erase binary disk file / cloud file
    await storageService.deleteFile(file.cloudPublicId || file.path);

    // Remove DB document
    await File.deleteOne({ _id: fileId });
  }

  /**
   * Updates file display name.
   */
  async renameFile(fileId, newName, ownerId) {
    const file = await File.findOneAndUpdate(
      { _id: fileId, owner: ownerId },
      { $set: { name: newName } },
      { new: true, runValidators: true }
    );
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    return file;
  }

  /**
   * Moves a file to another folder.
   */
  async moveFile(fileId, targetFolderId, ownerId) {
    const folderIdCoord = targetFolderId || null;
    await this._verifyFolderOwnership(folderIdCoord, ownerId);

    const file = await File.findOneAndUpdate(
      { _id: fileId, owner: ownerId },
      { $set: { folderId: folderIdCoord } },
      { new: true }
    );
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    return file;
  }

  /**
   * Cryptographically copies physical files and registers duplicate database lines.
   */
  async copyFile(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId })
      .select('+encryptionKey +initializationVector');
      
    if (!file) {
      throw new ApiError(404, 'Source file coordinates not found.');
    }

    // Decrypt original file key
    const originalFileKeyHex = securityUtility.decryptFileKey(file.encryptionKey);

    const uploadsDir = path.join(__dirname, '../uploads');
    let localEncryptedPath = file.path;
    let isTempCloudFile = false;

    // Download encrypted payload if it's on cloud
    if (file.path.startsWith('http')) {
      const tempDownloadPath = path.join(uploadsDir, `download-temp-copy-${Date.now()}`);
      await storageService.downloadCloudFile(file.path, tempDownloadPath);
      localEncryptedPath = tempDownloadPath;
      isTempCloudFile = true;
    }

    // Prepare temporary decrypted file path
    const decryptedTempName = `copy-temp-dec-${Date.now()}`;
    const decryptedTempPath = path.join(uploadsDir, decryptedTempName);

    try {
      // Decrypt source file to temporary location
      await encryptionService.decryptFile(localEncryptedPath, decryptedTempPath, originalFileKeyHex, file.initializationVector);

      // Clean up temporary downloaded encrypted cloud file if applicable
      if (isTempCloudFile) {
        await storageService.deleteFile(localEncryptedPath);
      }

      // Generate new keys for the copied file
      const newFileKeyHex = securityUtility.generateSymmetricKey();
      const newIvHex = securityUtility.generateIV();
      const encryptedNewKeyPayload = securityUtility.encryptFileKey(newFileKeyHex);

      // Prepare new encrypted target path
      const encryptedUniqueName = `enc-copy-${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const newEncryptedPath = path.join(uploadsDir, encryptedUniqueName);

      // Encrypt from temporary file to new encrypted path
      await encryptionService.encryptFile(decryptedTempPath, newEncryptedPath, newFileKeyHex, newIvHex);

      // Remove the temporary decrypted file
      await storageService.deleteFile(decryptedTempPath);

      let finalPath = newEncryptedPath;
      let cloudPublicId = null;

      if (storageService.provider === 'cloud') {
        const uploadResult = await storageService.saveFile(newEncryptedPath, `Copy of ${file.name}`);
        finalPath = uploadResult.secureUrl;
        cloudPublicId = uploadResult.publicId;
        // Erase local encrypted copy
        await storageService.deleteFile(newEncryptedPath);
      }

      // Register DB record with copy tag prefix name and new encryption coordinates
      const copiedFile = await File.create({
        name: `Copy of ${file.name}`,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        path: finalPath,
        cloudPublicId,
        folderId: file.folderId,
        owner: ownerId,
        encryptionKey: encryptedNewKeyPayload,
        initializationVector: newIvHex,
        fileHash: file.fileHash, // Hash remains the same
      });

      return copiedFile;
    } catch (err) {
      // Cleanup files on failure
      try { await storageService.deleteFile(decryptedTempPath); } catch (_) {}
      if (isTempCloudFile) {
        try { await storageService.deleteFile(localEncryptedPath); } catch (_) {}
      }
      throw new ApiError(500, `Cryptographic Copy Pipeline Failed: ${err.message}`);
    }
  }

  /**
   * Sets trash attributes.
   */
  async trashFile(fileId, ownerId) {
    const file = await File.findOneAndUpdate(
      { _id: fileId, owner: ownerId },
      { $set: { isTrashed: true, trashedAt: new Date() } },
      { new: true }
    );
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    return file;
  }

  /**
   * Restores file from trash quarantine.
   */
  async restoreFile(fileId, ownerId) {
    const file = await File.findOneAndUpdate(
      { _id: fileId, owner: ownerId },
      { $set: { isTrashed: false, trashedAt: null } },
      { new: true }
    );
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    return file;
  }

  /**
   * Inverts favorite tags.
   */
  async toggleFavorite(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId });
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }

    file.isFavorite = !file.isFavorite;
    await file.save();
    return file;
  }

  /**
   * Builds dynamic query selectors to lists, paginate, and filter file elements.
   */
  async listFiles(ownerId, options = {}) {
    const {
      folderId,
      isFavorite,
      isTrashed,
      search,
      mimeType,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20,
    } = options;

    const query = { owner: ownerId };

    // Trashed checking default (show only non-trashed elements unless asked)
    if (typeof isTrashed !== 'undefined') {
      query.isTrashed = isTrashed === 'true' || isTrashed === true;
    } else {
      query.isTrashed = false;
    }

    // Favorite checks
    if (typeof isFavorite !== 'undefined') {
      query.isFavorite = isFavorite === 'true' || isFavorite === true;
    }

    // Folder containment checks (null implies root directory files)
    if (typeof folderId !== 'undefined') {
      query.folderId = folderId === 'null' || folderId === null ? null : folderId;
    }

    // Case-insensitive name query filters
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    // MIME type checking (e.g. document, image)
    if (mimeType) {
      if (mimeType === 'image') {
        query.mimeType = { $regex: /^image\// };
      } else if (mimeType === 'video') {
        query.mimeType = { $regex: /^video\// };
      } else if (mimeType === 'audio') {
        query.mimeType = { $regex: /^audio\// };
      } else if (mimeType === 'document') {
        query.mimeType = { $regex: /pdf|word|excel|powerpoint|text|rtf|epub/i };
      } else {
        query.mimeType = mimeType;
      }
    }

    const sortConfig = {};
    sortConfig[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const skipCount = (parseInt(page) - 1) * parseInt(limit);

    const totalFiles = await File.countDocuments(query);
    const files = await File.find(query)
      .sort(sortConfig)
      .skip(skipCount)
      .limit(parseInt(limit));

    return {
      files,
      page: parseInt(page),
      limit: parseInt(limit),
      totalFiles,
      totalPages: Math.ceil(totalFiles / limit),
    };
  }

  /**
   * Cryptographic integrity auditor checking decrypted storage payload blocks
   * against the registered ledger hash database coordinates.
   */
  async verifyFileIntegrity(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId })
      .select('+encryptionKey +initializationVector');
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }

    // 1. Decrypt key wrapper coordinates
    const fileKeyHex = securityUtility.decryptFileKey(file.encryptionKey);

    const uploadsDir = path.join(__dirname, '../uploads');
    let localEncryptedPath = file.path;
    let isTempCloudFile = false;

    // Download encrypted payload if it's on cloud
    if (file.path.startsWith('http')) {
      const tempDownloadPath = path.join(uploadsDir, `download-temp-verify-${Date.now()}`);
      await storageService.downloadCloudFile(file.path, tempDownloadPath);
      localEncryptedPath = tempDownloadPath;
      isTempCloudFile = true;
    }

    // 2. Prepare transient decrypted sandbox path
    const decryptedTempName = `verify-temp-${file._id}-${Date.now()}`;
    const decryptedTempPath = path.join(uploadsDir, decryptedTempName);

    try {
      // 3. Decrypt transient file payload blocks
      await encryptionService.decryptFile(localEncryptedPath, decryptedTempPath, fileKeyHex, file.initializationVector);

      // Clean up temporary downloaded encrypted cloud file if applicable
      if (isTempCloudFile) {
        await storageService.deleteFile(localEncryptedPath);
      }

      // 4. Calculate SHA-256 hash checksum of decrypted payload
      const computedHash = await hashUtility.generateFileHash(decryptedTempPath);

      // 5. Erase decrypted footprint asynchronously immediately after checksum resolves
      await storageService.deleteFile(decryptedTempPath);

      // 6. Compare with immutable original ledger hash
      const verified = (computedHash === file.fileHash);

      return {
        verified,
        storedHash: file.fileHash,
        computedHash,
      };
    } catch (err) {
      // Cleanup transient files if pipeline crashed midway
      try { await storageService.deleteFile(decryptedTempPath); } catch (_) {}
      if (isTempCloudFile) {
        try { await storageService.deleteFile(localEncryptedPath); } catch (_) {}
      }
      throw new ApiError(500, `Cryptographic Verification Pipeline Failed: ${err.message}`);
    }
  }

  /**
   * Cryptographic Key Rotation (Re-Enveloping).
   * Decrypts the file using the original key, generates a new key/IV,
   * re-encrypts the file payload, and updates the database records.
   */
  async rotateFileKey(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId })
      .select('+encryptionKey +initializationVector');
    if (!file) {
      throw new ApiError(404, 'Requested file record not found.');
    }
    if (file.isTrashed) {
      throw new ApiError(400, 'Security Exception: Cannot rotate keys of elements inside trash quarantine.');
    }

    const originalKeyHex = securityUtility.decryptFileKey(file.encryptionKey);
    const uploadsDir = path.join(__dirname, '../uploads');
    let localEncryptedPath = file.path;
    let isTempCloudFile = false;

    // Download encrypted payload if it's on cloud
    if (file.path.startsWith('http')) {
      const tempDownloadPath = path.join(uploadsDir, `download-temp-rotate-${Date.now()}`);
      await storageService.downloadCloudFile(file.path, tempDownloadPath);
      localEncryptedPath = tempDownloadPath;
      isTempCloudFile = true;
    }

    const decryptedTempName = `rotate-temp-${file._id}-${Date.now()}`;
    const decryptedTempPath = path.join(uploadsDir, decryptedTempName);

    try {
      // 1. Decrypt current payload to a temporary file
      await encryptionService.decryptFile(localEncryptedPath, decryptedTempPath, originalKeyHex, file.initializationVector);

      // Clean up temporary downloaded encrypted cloud file if applicable
      if (isTempCloudFile) {
        await storageService.deleteFile(localEncryptedPath);
      }

      // 2. Generate a brand new symmetric key and IV
      const newKeyHex = securityUtility.generateSymmetricKey();
      const newIvHex = securityUtility.generateIV();
      const encryptedNewKeyPayload = securityUtility.encryptFileKey(newKeyHex);

      // 3. Prepare new encrypted path
      const uniqueName = `enc-rot-${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const newEncryptedPath = path.join(uploadsDir, uniqueName);

      // 4. Re-encrypt from temp decrypted file to the new path
      await encryptionService.encryptFile(decryptedTempPath, newEncryptedPath, newKeyHex, newIvHex);

      // 5. Delete unencrypted temporary file
      await storageService.deleteFile(decryptedTempPath);

      let finalPath = newEncryptedPath;
      let cloudPublicId = file.cloudPublicId;

      if (storageService.provider === 'cloud') {
        const uploadResult = await storageService.saveFile(newEncryptedPath, file.name);
        finalPath = uploadResult.secureUrl;
        cloudPublicId = uploadResult.publicId;

        // Erase local encrypted copy
        await storageService.deleteFile(newEncryptedPath);

        // Delete the old cloud file
        if (file.cloudPublicId) {
          await storageService.deleteFile(file.cloudPublicId);
        }
      } else {
        // Delete old encrypted file from local disk
        await storageService.deleteFile(file.path);
      }

      // 6. Generate simulated transaction hash for the cryptographic transition
      const crypto = require('crypto');
      const txHash = crypto.createHash('sha256')
        .update(`${file.initializationVector}-${newIvHex}-${Date.now()}`)
        .digest('hex');

      // 7. Save updated properties to database
      file.path = finalPath;
      file.cloudPublicId = cloudPublicId;
      const oldIv = file.initializationVector;
      file.encryptionKey = encryptedNewKeyPayload;
      file.initializationVector = newIvHex;

      if (!file.keyRotations) {
        file.keyRotations = [];
      }
      file.keyRotations.push({
        rotatedAt: new Date(),
        rotatedBy: ownerId,
        previousIv: oldIv,
        currentIv: newIvHex,
        transactionHash: txHash,
      });

      await file.save();

      return {
        success: true,
        message: 'Cryptographic envelope keys rotated successfully.',
        file,
      };
    } catch (err) {
      // Attempt cleanup of temp unencrypted file if exists
      try { await storageService.deleteFile(decryptedTempPath); } catch (_) {}
      if (isTempCloudFile) {
        try { await storageService.deleteFile(localEncryptedPath); } catch (_) {}
      }
      throw new ApiError(500, `Key Rotation Pipeline Failed: ${err.message}`);
    }
  }
}

module.exports = new FileService();
