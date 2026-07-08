const crypto = require('crypto');
const fs = require('fs');

/**
 * Calculates SHA-256 hash of a file on disk.
 * Uses streams to prevent heavy heap usage for large files.
 * @param {string} filePath - Absolute path to target file
 * @returns {Promise<string>} Hexadecimal SHA-256 hash
 */
const generateFileHash = (filePath) => {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const readStream = fs.createReadStream(filePath);

    readStream.on('data', (chunk) => {
      hash.update(chunk);
    });

    readStream.on('end', () => {
      resolve(hash.digest('hex'));
    });

    readStream.on('error', (err) => {
      reject(err);
    });
  });
};

module.exports = {
  generateFileHash,
};
