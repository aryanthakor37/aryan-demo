const crypto = require('crypto');
const fs = require('fs');
const { pipeline } = require('stream').promises;
const ApiError = require('../utils/ApiError');

/**
 * Encryption Service.
 * Leverages native Node stream pipelines for high-performance file cryptography.
 */
class EncryptionService {
  /**
   * Encrypts a local file using AES-256-CBC.
   * @param {string} sourcePath - Unencrypted temporary file
   * @param {string} destPath - Target encrypted file path
   * @param {string} fileKeyHex - 32-byte hex key
   * @param {string} ivHex - 16-byte hex IV
   * @returns {Promise<void>}
   */
  async encryptFile(sourcePath, destPath, fileKeyHex, ivHex) {
    try {
      const key = Buffer.from(fileKeyHex, 'hex');
      const iv = Buffer.from(ivHex, 'hex');
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);

      const readStream = fs.createReadStream(sourcePath);
      const writeStream = fs.createWriteStream(destPath);

      // Securely pipe read -> cipher -> write
      await pipeline(readStream, cipher, writeStream);
    } catch (err) {
      throw new ApiError(
        500,
        `Cryptographic Exception: File encryption pipeline failed. ${err.message}`
      );
    }
  }

  /**
   * Decrypts an encrypted file using AES-256-CBC.
   * @param {string} sourcePath - Encrypted file path on disk
   * @param {string} destPath - Temporary decrypted destination file
   * @param {string} fileKeyHex - 32-byte hex key
   * @param {string} ivHex - 16-byte hex IV
   * @returns {Promise<void>}
   */
  async decryptFile(sourcePath, destPath, fileKeyHex, ivHex) {
    try {
      const key = Buffer.from(fileKeyHex, 'hex');
      const iv = Buffer.from(ivHex, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);

      const readStream = fs.createReadStream(sourcePath);
      const writeStream = fs.createWriteStream(destPath);

      // Pipe encrypted read -> decipher -> decrypted write
      await pipeline(readStream, decipher, writeStream);
    } catch (err) {
      throw new ApiError(
        500,
        `Cryptographic Exception: File decryption pipeline failed. ${err.message}`
      );
    }
  }
}

module.exports = new EncryptionService();
