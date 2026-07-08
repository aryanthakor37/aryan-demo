const fs = require('fs');
const path = require('path');

const LOGS_DIR = path.join(__dirname, '../logs');

// Ensure logs directory exists
if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

/**
 * Formats log messages.
 * @param {string} level - Log level (info, warn, error, debug)
 * @param {string} message - Main log message
 * @param {any} [meta] - Optional metadata object/string
 * @returns {string} Formatted log entry
 */
const formatMessage = (level, message, meta = '') => {
  const timestamp = new Date().toISOString();
  const metaString = meta 
    ? ` | Meta: ${meta instanceof Error ? meta.stack : JSON.stringify(meta)}` 
    : '';
  return `[${timestamp}] [${level.toUpperCase()}]: ${message}${metaString}\n`;
};

/**
 * Appends log to specified file.
 * @param {string} filename - Target log file
 * @param {string} formattedMsg - Preformatted message
 */
const writeLog = (filename, formattedMsg) => {
  fs.appendFile(path.join(LOGS_DIR, filename), formattedMsg, (err) => {
    if (err) {
      console.error(`Failed to write to log file ${filename}:`, err);
    }
  });
};

const logger = {
  info: (message, meta) => {
    const formatted = formatMessage('info', message, meta);
    console.log(`\x1b[32m${formatted.trim()}\x1b[0m`); // Green text for console
    writeLog('combined.log', formatted);
  },
  error: (message, meta) => {
    const formatted = formatMessage('error', message, meta);
    console.error(`\x1b[31m${formatted.trim()}\x1b[0m`); // Red text for console
    writeLog('error.log', formatted);
    writeLog('combined.log', formatted);
  },
  warn: (message, meta) => {
    const formatted = formatMessage('warn', message, meta);
    console.warn(`\x1b[33m${formatted.trim()}\x1b[0m`); // Yellow text for console
    writeLog('combined.log', formatted);
  },
  debug: (message, meta) => {
    if (process.env.NODE_ENV !== 'production') {
      const formatted = formatMessage('debug', message, meta);
      console.log(`\x1b[36m${formatted.trim()}\x1b[0m`); // Cyan text for console
      writeLog('combined.log', formatted);
    }
  }
};

module.exports = logger;
