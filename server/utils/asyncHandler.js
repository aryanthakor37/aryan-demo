/**
 * Wraps Express middleware/route handlers to catch async errors and pass them to the next middleware.
 * Eliminates the need for repeating try/catch blocks in controller methods.
 * @param {Function} requestHandler - Async express request handler function
 * @returns {Function} Express middleware function
 */
const asyncHandler = (requestHandler) => {
  return (req, res, next) => {
    Promise.resolve(requestHandler(req, res, next)).catch((err) => next(err));
  };
};

module.exports = asyncHandler;
