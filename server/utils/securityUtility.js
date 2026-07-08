const crypto = require('crypto');
const ApiError = require('./ApiError');

/**
 * Helper to fetch and validate the server master key.
 */
const getMasterKey = () => {
  const masterKeyHex = process.env.FILE_ENCRYPTION_KEY;
  if (!masterKeyHex || masterKeyHex.length !== 64) {
    throw new ApiError(
      500,
      'Security Configuration Error: FILE_ENCRYPTION_KEY master key is missing or invalid.'
    );
  }
  return Buffer.from(masterKeyHex, 'hex');
};

/**
 * Security Utility.
 * Manages symmetric key generation, IV generation, and envelope key cipher processes.
 */
class SecurityUtility {
  /**
   * Generates a random 256-bit symmetric file key.
   */
  generateSymmetricKey() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Generates a random 128-bit Initialization Vector.
   */
  generateIV() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Encrypts a file-specific symmetric key using the master envelope key.
   */
  encryptFileKey(fileKeyHex) {
    try {
      const masterKey = getMasterKey();
      const iv = crypto.randomBytes(16);
      
      const cipher = crypto.createCipheriv('aes-256-cbc', masterKey, iv);
      let encrypted = cipher.update(fileKeyHex, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      // Prepend IV to the encrypted key payload for separation
      return `${iv.toString('hex')}:${encrypted}`;
    } catch (err) {
      throw new ApiError(
        500,
        `Key Encryption Failure: Key wrapper compilation rejected. ${err.message}`
      );
    }
  }

  /**
   * Decrypts a file-specific symmetric key using the master envelope key.
   */
  decryptFileKey(encryptedPayload) {
    try {
      const masterKey = getMasterKey();
      const parts = encryptedPayload.split(':');
      
      if (parts.length !== 2) {
        throw new Error('Key payload format is invalid.');
      }

      const iv = Buffer.from(parts[0], 'hex');
      const encryptedKey = Buffer.from(parts[1], 'hex');

      const decipher = crypto.createDecipheriv('aes-256-cbc', masterKey, iv);
      let decrypted = decipher.update(encryptedKey, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (err) {
      throw new ApiError(
        500,
        `Key Decryption Failure: Key wrapper resolution rejected. ${err.message}`
      );
    }
  }
}

module.exports = new SecurityUtility();
