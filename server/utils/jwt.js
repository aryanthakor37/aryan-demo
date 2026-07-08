const User = require('../models/User');
const ApiError = require('./ApiError');

// Access Token Cookie Options (HTTP Only, secure flag in production, 15m expiration)
const accessTokenCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 15 * 60 * 1000, // 15 minutes in milliseconds
};

// Refresh Token Cookie Options (HTTP Only, secure flag in production, 7d expiration)
const refreshTokenCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
};

/**
 * Generates both access and refresh tokens for a user, saving the refresh token to the DB.
 * @param {string} userId - MongoDB ObjectID of the user
 * @returns {Promise<Object>} Resolves with { accessToken, refreshToken }
 */
const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User does not exist inside system directories.');
    }

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    // Persist refresh token to database
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      error.statusCode || 500,
      error.message || 'An error occurred during cryptographic token generation.'
    );
  }
};

module.exports = {
  generateAccessAndRefreshTokens,
  accessTokenCookieOptions,
  refreshTokenCookieOptions,
};
