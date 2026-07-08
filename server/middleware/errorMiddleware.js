const ApiError = require('../utils/ApiError');

/**
 * Global Express Error Handling Middleware.
 * Catches all operational and programming errors thrown during route execution.
 * Standardizes the error JSON format.
 */
const errorHandler = (err, req, res, next) => {
  console.error('ERROR_MIDDLEWARE_CATCHED:', err);
  let error = err;

  // Check if error is a custom ApiError instance, otherwise wrap it
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message, error.errors || [], err.stack);
  }

  // Handle Mongoose duplicate key errors (e.g. registration email collision)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const message = `Duplicate value error: ${field} already exists inside database registry.`;
    error = new ApiError(409, message);
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((val) => ({
      field: val.path,
      message: val.message,
    }));
    error = new ApiError(400, 'Database validations failed.', errors);
  }

  // Handle Mongoose cast errors (invalid MongoDB ObjectIDs)
  if (err.name === 'CastError') {
    error = new ApiError(404, `Resource not found. Invalid path coordinate: ${err.value}.`);
  }

  // Handle invalid/expired JWT access tokens ciphers
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Unauthorized: Cryptographic token validation failed.');
  }

  if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Unauthorized: Session credentials expired. Request renewal.');
  }

  // Prepare standard payload response
  const response = {
    success: false,
    message: error.message,
    errors: error.errors || [],
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  };

  res.status(error.statusCode || 500).json(response);
};

module.exports = errorHandler;
