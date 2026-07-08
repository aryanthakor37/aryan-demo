/**
 * Custom Response Class for standardizing API responses.
 * Simplifies and unifies success response envelopes across all routes.
 */
class ApiResponse {
  /**
   * @param {number} statusCode - HTTP status code (e.g. 200, 201)
   * @param {any} data - Core response payload data object
   * @param {string} [message="Success"] - Short diagnostic status description
   */
  constructor(statusCode, data, message = 'Success') {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400; // Success is true for codes < 400
  }
}

module.exports = ApiResponse;
