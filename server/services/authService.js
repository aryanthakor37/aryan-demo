const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { generateAccessAndRefreshTokens } = require('../utils/jwt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * Service Layer for Auth.
 * Isolates core database operations from transport handlers.
 */
class AuthService {
  /**
   * Registers a new user node.
   */
  async registerUser(name, email, password) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new ApiError(409, 'User with these email coordinates already exists.');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const hashedVerificationToken = crypto.createHash('sha256').update(verificationToken).digest('hex');

    const isFirstUser = (await User.countDocuments({})) === 0;
    const role = isFirstUser ? 'admin' : 'user';

    const user = await User.create({
      name,
      email,
      password,
      role,
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    });
    
    // Retrieve the user document minus selected password
    const createdUser = await User.findById(user._id);
    if (!createdUser) {
      throw new ApiError(500, 'Database registration error occurred.');
    }

    return { user: createdUser, verificationToken };
  }

  /**
   * Validates credentials and logs in the user.
   * Includes brute-force lockout protection (5 failed attempts = 15 min lock).
   */
  async loginUser(email, password) {
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      throw new ApiError(401, 'Invalid user credentials ciphers.');
    }

    // Check if account is temporarily locked from brute-force protection
    if (user.isLocked()) {
      const remainingMs = user.lockUntil - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60000);
      throw new ApiError(
        423,
        `Security lockout active. This operator node is locked for ${remainingMin} minute(s) due to repeated failed authentication attempts.`
      );
    }

    const isPasswordCorrect = await user.isPasswordCorrect(password);
    if (!isPasswordCorrect) {
      // Track failed attempt and potentially lock the account
      await user.incrementLoginAttempts();
      const attemptsRemaining = Math.max(0, 5 - (user.loginAttempts + 1));
      throw new ApiError(
        401,
        attemptsRemaining > 0
          ? `Invalid user credentials ciphers. ${attemptsRemaining} attempt(s) remaining before lockout.`
          : 'Invalid user credentials ciphers. Account has been locked for 15 minutes.'
      );
    }

    // Double check status block overrides
    if (user.status === 'blocked') {
      throw new ApiError(
        403,
        'Forbidden: This operator node has been locked for security audit violations.'
      );
    }

    // Enforce email verification before allowing login
    if (!user.isVerified) {
      throw new ApiError(
        403,
        'Email verification required. Please check your inbox and verify your email address before logging in.'
      );
    }

    // Reset failed login attempts on successful authentication
    await user.resetLoginAttempts();

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);
    
    const loggedInUser = await User.findById(user._id);
    return { user: loggedInUser, accessToken, refreshToken };
  }

  /**
   * Clears active session refresh tokens.
   */
  async logoutUser(userId) {
    await User.findByIdAndUpdate(
      userId,
      {
        $unset: { refreshToken: 1 },
      },
      { new: true }
    );
  }

  /**
   * Validates refresh token and issues new keypairs.
   */
  async refreshAccessToken(incomingRefreshToken) {
    if (!incomingRefreshToken) {
      throw new ApiError(401, 'Unauthorized: Refresh credentials trace missing.');
    }

    try {
      const decoded = jwt.verify(incomingRefreshToken, process.env.JWT_REFRESH_SECRET);
      const user = await User.findById(decoded._id).select('+refreshToken');

      if (!user || user.refreshToken !== incomingRefreshToken) {
        throw new ApiError(401, 'Unauthorized: Refresh token expired or invalid.');
      }

      if (user.status === 'blocked') {
        throw new ApiError(403, 'Forbidden: Account has been locked.');
      }

      const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);
      return { accessToken, refreshToken };
    } catch (err) {
      throw new ApiError(
        401,
        err.message || 'Unauthorized: Invalid refresh credentials.'
      );
    }
  }

  /**
   * Returns authenticated session details.
   */
  async getCurrentUser(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new ApiError(404, 'Operator session details not found.');
    }
    return user;
  }

  /**
   * Updates profile operator details.
   */
  async updateUserProfile(userId, name) {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { name } },
      { new: true, runValidators: true }
    );
    if (!user) {
      throw new ApiError(404, 'Operator details update failed.');
    }
    return user;
  }

  /**
   * Updates credentials passphrase.
   */
  async changeUserPassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+password');
    if (!user) {
      throw new ApiError(404, 'User coordinates not located.');
    }

    const isPasswordCorrect = await user.isPasswordCorrect(currentPassword);
    if (!isPasswordCorrect) {
      throw new ApiError(401, 'Invalid current passphrase credentials.');
    }

    user.password = newPassword;
    await user.save();
  }

  /**
   * Dispatches reset token coordinates.
   */
  async forgotUserPassword(email) {
    const user = await User.findOne({ email });
    if (!user) {
      throw new ApiError(404, 'No operator node maps to specified email.');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Token active for 10 minutes
    user.passwordResetToken = hashedResetToken;
    user.passwordResetExpires = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    return resetToken;
  }

  /**
   * Calibrates password coordinates with reset tokens verification.
   */
  async resetUserPassword(resetToken, newPassword) {
    const hashedResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedResetToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      throw new ApiError(400, 'Security reset token is invalid or has expired.');
    }

    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
  }

  /**
   * Verifies user email verification token.
   */
  async verifyEmail(verificationToken) {
    const hashedVerificationToken = crypto.createHash('sha256').update(verificationToken).digest('hex');

    const user = await User.findOne({
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpires: { $gt: Date.now() },
    });

    if (!user) {
      throw new ApiError(400, 'Security email verification token is invalid or has expired.');
    }

    user.isVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });
  }
}

module.exports = new AuthService();
