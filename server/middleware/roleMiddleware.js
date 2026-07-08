const ApiError = require('../utils/ApiError');

/**
 * Middleware to check authorization role clearance levels.
 * Restricts endpoint actions to specific user clearance levels.
 * @param {...string} roles - Array of authorized roles (e.g. 'admin', 'user')
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    // Safety check if authentication middleware was skipped
    if (!req.user) {
      return next(
        new ApiError(401, 'Unauthorized: Request operator context not authenticated.')
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Forbidden: Elevated clearance level required. Authorized roles: [${roles.join(', ')}].`
        )
      );
    }

    next();
  };
};

module.exports = authorizeRoles;
