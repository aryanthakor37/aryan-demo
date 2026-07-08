const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Middleware to authenticate requests using JSON Web Tokens (JWT).
 * Resolves tokens from secure HTTP-Only cookies or standard Bearer headers.
 */
const verifyJWT = asyncHandler(async (req, res, next) => {
  const token =
    req.header('Authorization')?.replace('Bearer ', '') ||
    req.cookies?.accessToken;

  if (!token) {
    throw new ApiError(401, 'Unauthorized: Cryptographic access credentials missing.');
  }

  try {
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    
    // Fetch associated user context while hiding password properties
    const user = await User.findById(decodedToken._id).select('-password');

    if (!user) {
      throw new ApiError(401, 'Unauthorized: Invalid access token signature.');
    }

    // Check if system administrator has locked this account
    if (user.status === 'blocked') {
      throw new ApiError(
        403,
        'Forbidden: This operator node has been locked for security audit violations.'
      );
    }

    // Attach user payload context to the request pipeline
    req.user = user;
    next();
  } catch (error) {
    throw new ApiError(
      401,
      error.message || 'Unauthorized: Access token validation failed.'
    );
  }
});

module.exports = verifyJWT;
