/**
 * Custom Error Class for standardizing API response exceptions.
 * Extends the native JavaScript Error class.
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {string} [message="Something went wrong"] - Error description
   * @param {Array} [errors=[]] - Array of specific errors/validation feedback
   * @param {string} [stack=""] - Custom stack trace
   */
  constructor(
    statusCode,
    message = "Something went wrong",
    errors = [],
    stack = ""
  ) {
    super(message);
    this.statusCode = statusCode;
    this.data = null;
    this.message = message;
    this.success = false;
    this.errors = errors;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

module.exports = ApiError;
