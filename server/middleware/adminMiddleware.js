const ApiError = require('../utils/ApiError');

/**
 * Middleware to enforce Admin role boundaries.
 * Must be executed AFTER the verifyJWT authMiddleware.
 */
const verifyAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Unauthorized. Authentication required.'));
  }

  if (req.user.role !== 'admin') {
    return next(new ApiError(403, 'Forbidden. Admin privileges required.'));
  }

  next();
};

module.exports = verifyAdmin;
