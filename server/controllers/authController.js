const authService = require('../services/authService');
const activityService = require('../services/activityService');
const { accessTokenCookieOptions, refreshTokenCookieOptions } = require('../utils/jwt');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const Session = require('../models/Session');
const ApiError = require('../utils/ApiError');
const { generateAccessAndRefreshTokens } = require('../utils/jwt');
const socketManager = require('../socket/socketManager');

const parseUserAgent = (uaString) => {
  if (!uaString) return { device: 'Unknown Device', browser: 'Unknown Browser' };
  
  let device = 'Windows Device';
  if (uaString.includes('Macintosh') || uaString.includes('Mac OS')) device = 'macOS Device';
  else if (uaString.includes('iPhone')) device = 'iPhone';
  else if (uaString.includes('iPad')) device = 'iPad';
  else if (uaString.includes('Android')) device = 'Android Device';
  else if (uaString.includes('Linux')) device = 'Linux Device';

  let browser = 'Unknown Browser';
  if (uaString.includes('Firefox')) browser = 'Mozilla Firefox';
  else if (uaString.includes('Chrome') && !uaString.includes('Chromium')) browser = 'Google Chrome';
  else if (uaString.includes('Safari') && !uaString.includes('Chrome')) browser = 'Apple Safari';
  else if (uaString.includes('Edge')) browser = 'Microsoft Edge';
  
  return { device, browser };
};

/**
 * Controller Layer for Auth.
 * Handles HTTP request validation checks, cookie dispatches, and payload responses.
 */
class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  register = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    const { user, verificationToken } = await authService.registerUser(
      name,
      email,
      password
    );

    const sendEmail = require('../utils/sendEmail');
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-email/${verificationToken}`;

    try {
      await sendEmail({
        to: email,
        subject: '🔐 Verify Your Email — AI Cyber Vault',
        text: `Hello ${name},\n\nWelcome to AI Cyber Vault. Please verify your email by visiting: ${verificationUrl}\n\nThis link expires in 24 hours.`,
        html: `
          <div style="background-color:#080c18;padding:40px 20px;font-family:'Courier New',monospace;">
            <div style="max-width:500px;margin:0 auto;background-color:#0d1117;border:1px solid #00f0ff33;border-radius:4px;padding:30px;">
              <h2 style="color:#00f0ff;margin:0 0 8px;font-size:18px;letter-spacing:2px;">🔐 AI CYBER VAULT</h2>
              <p style="color:#94a3b8;font-size:12px;margin:0 0 24px;letter-spacing:1px;">CRYPTOGRAPHIC STORAGE GATEWAY</p>
              <hr style="border:none;border-top:1px solid #1e293b;margin:0 0 24px;" />
              <h3 style="color:#f1f5f9;margin:0 0 12px;font-size:15px;">Hello ${name},</h3>
              <p style="color:#94a3b8;font-size:13px;line-height:1.6;margin:0 0 24px;">
                Welcome to the AI Cyber Vault security network. Your operator credentials have been initialized. 
                Please verify your email address to activate your account.
              </p>
              <a href="${verificationUrl}" style="background-color:#00f0ff;color:#080c18;padding:12px 28px;text-decoration:none;border-radius:2px;font-family:monospace;font-weight:bold;font-size:13px;display:inline-block;letter-spacing:1px;">
                ✓ VERIFY EMAIL ADDRESS
              </a>
              <p style="color:#64748b;font-size:11px;margin:24px 0 0;line-height:1.5;">
                This verification link expires in 24 hours.<br/>
                If you did not create this account, please ignore this email.
              </p>
            </div>
          </div>`
      });
    } catch (mailErr) {
      console.error('Mail Warning: Failed to send verification email.', mailErr);
    }

    socketManager.logServerAction(
      'OPERATOR_REGISTER',
      `New operator registry coordinates initialized for ${name} (${email})`,
      'success'
    );

    await activityService.logActivity({
      userId: user._id,
      action: 'OTHER',
      description: `New operator account created for ${name} (${email})`,
      req
    });

    res
      .status(201)
      .json({
        success: true,
        message: 'Operator credentials initialized. Please check your email to verify your account.',
        data: { user, verificationToken },
      });
  });

  /**
   * POST /api/v1/auth/login
   */
  login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const { user, accessToken, refreshToken } = await authService.loginUser(
      email,
      password
    );

    socketManager.logServerAction(
      'OPERATOR_LOGIN',
      `Operator credentials verified successfully for ${email}`,
      'success'
    );

    await activityService.logActivity({
      userId: user._id,
      action: 'LOGIN',
      description: `Operator logged into vault console (${email})`,
      req
    });

    const ua = req.headers['user-agent'] || '';
    const { device, browser } = parseUserAgent(ua);
    const ipAddress = req.ip || req.connection.remoteAddress || '0.0.0.0';
    const crypto = require('crypto');
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    await Session.create({
      userId: user._id,
      tokenHash,
      device,
      browser,
      ipAddress,
      isActive: true,
      lastActive: new Date()
    });

    res
      .status(200)
      .cookie('accessToken', accessToken, accessTokenCookieOptions)
      .cookie('refreshToken', refreshToken, refreshTokenCookieOptions)
      .json({
        success: true,
        message: 'Operator credentials verified. Access granted.',
        data: { user, token: accessToken },
      });
  });

  /**
   * POST /api/v1/auth/logout
   */
  logout = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken;
    if (incomingRefreshToken) {
      const crypto = require('crypto');
      const tokenHash = crypto.createHash('sha256').update(incomingRefreshToken).digest('hex');
      await Session.findOneAndUpdate({ tokenHash }, { isActive: false });
    }

    await authService.logoutUser(req.user._id);

    await activityService.logActivity({
      userId: req.user._id,
      action: 'LOGOUT',
      description: 'Operator session terminated',
      req
    });

    // Clear access and refresh cookies safely
    const clearOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    };

    res
      .status(200)
      .clearCookie('accessToken', clearOptions)
      .clearCookie('refreshToken', clearOptions)
      .json({
        success: true,
        message: 'Operator session terminated successfully.',
      });
  });

  /**
   * POST /api/v1/auth/refresh-token
   */
  refresh = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken;

    if (!incomingRefreshToken) {
      throw new ApiError(401, 'Unauthorized access request. Refresh token missing.');
    }

    const { accessToken, refreshToken } = await authService.refreshAccessToken(incomingRefreshToken);

    // Rotate session credentials
    const crypto = require('crypto');
    const oldTokenHash = crypto.createHash('sha256').update(incomingRefreshToken).digest('hex');
    const newTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await Session.findOneAndUpdate({ tokenHash: oldTokenHash }, { tokenHash: newTokenHash, lastActive: new Date() });

    res
      .status(200)
      .cookie('accessToken', accessToken, accessTokenCookieOptions)
      .cookie('refreshToken', refreshToken, refreshTokenCookieOptions)
      .json({
        success: true,
        message: 'Session credentials renewed successfully.',
        data: { token: accessToken },
      });
  });

  /**
   * POST /api/v1/auth/forgot-password
   */
  forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;

    const resetToken = await authService.forgotUserPassword(email);
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;
    const sendEmail = require('../utils/sendEmail');

    try {
      await sendEmail({
        to: email,
        subject: '🔑 Password Reset — AI Cyber Vault',
        text: `You have triggered a credentials reset. Access this link to restore access: ${resetUrl}\n\nThis link expires in 10 minutes.\n\nIf you did not request this, ignore this email.`,
        html: `
          <div style="background-color:#080c18;padding:40px 20px;font-family:'Courier New',monospace;">
            <div style="max-width:500px;margin:0 auto;background-color:#0d1117;border:1px solid #ff005533;border-radius:4px;padding:30px;">
              <h2 style="color:#ff0055;margin:0 0 8px;font-size:18px;letter-spacing:2px;">🔑 AI CYBER VAULT</h2>
              <p style="color:#94a3b8;font-size:12px;margin:0 0 24px;letter-spacing:1px;">SECURITY CREDENTIALS RESET</p>
              <hr style="border:none;border-top:1px solid #1e293b;margin:0 0 24px;" />
              <h3 style="color:#f1f5f9;margin:0 0 12px;font-size:15px;">Password Reset Requested</h3>
              <p style="color:#94a3b8;font-size:13px;line-height:1.6;margin:0 0 24px;">
                A credentials reset has been requested for your operator node. 
                Click the button below to set a new master passphrase.
              </p>
              <a href="${resetUrl}" style="background-color:#ff0055;color:#f1f5f9;padding:12px 28px;text-decoration:none;border-radius:2px;font-family:monospace;font-weight:bold;font-size:13px;display:inline-block;letter-spacing:1px;">
                ⟳ RESET CREDENTIALS
              </a>
              <p style="color:#64748b;font-size:11px;margin:24px 0 0;line-height:1.5;">
                This reset link expires in 10 minutes.<br/>
                If you did not request this reset, your account is safe — ignore this email.
              </p>
            </div>
          </div>`
      });
    } catch (mailErr) {
      console.error('Mail Error: Failed to dispatch reset instructions.', mailErr);
    }

    res.status(200).json({
      success: true,
      message: 'If the coordinates map to a registered user, reset parameters have been dispatched.',
    });
  });

  /**
   * POST /api/v1/auth/reset-password
   */
  resetPassword = asyncHandler(async (req, res) => {
    const token = req.params.token || req.body.token;
    const { password } = req.body;

    await authService.resetUserPassword(token, password);

    res.status(200).json({
      success: true,
      message: 'Master key successfully reset. Access pathways re-enabled.',
    });
  });

  /**
   * POST /api/v1/auth/change-password
   */
  changePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    await authService.changeUserPassword(req.user._id, oldPassword, newPassword);

    await activityService.logActivity({
      userId: req.user._id,
      action: 'PASSWORD_CHANGE',
      description: 'Operator master passphrase updated',
      req
    });

    res.status(200).json({
      success: true,
      message: 'Security credentials updated successfully.',
    });
  });

  /**
   * GET /api/v1/auth/profile
   */
  me = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);

    res.status(200).json({
      success: true,
      data: { user },
    });
  });

  /**
   * PATCH /api/v1/auth/update-profile
   */
  updateProfile = asyncHandler(async (req, res) => {
    const { name } = req.body;

    const updatedUser = await authService.updateUserProfile(req.user._id, name);

    res.status(200).json({
      success: true,
      message: 'Operator profile details updated successfully.',
      data: { user: updatedUser },
    });
  });

  /**
   * POST /api/v1/auth/verify-email/:token
   */
  verifyEmail = asyncHandler(async (req, res) => {
    const { token } = req.params;
    await authService.verifyEmail(token);
    res.status(200).json({
      success: true,
      message: 'Operator email coordinates verified successfully.',
    });
  });

  /**
   * POST /api/v1/auth/simulate
   */
  simulate = asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      throw new ApiError(403, 'Security Exception: Simulation endpoint is only active in development environments.');
    }
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid simulation role specified.' });
    }

    const User = require('../models/User');
    let user = await User.findOne({ role });

    if (!user) {
      const email = `${role}_simulator@vault.ai`;
      const name = role === 'admin' ? 'Simulator Administrator' : 'Simulator Operator';
      
      user = await User.create({
        name,
        email,
        password: 'Password123!',
        role,
        isVerified: true
      });
    }

    const { generateAccessAndRefreshTokens } = require('../utils/jwt');
    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);

    res
      .status(200)
      .cookie('accessToken', accessToken, accessTokenCookieOptions)
      .cookie('refreshToken', refreshToken, refreshTokenCookieOptions)
      .json({
        success: true,
        message: `Simulation tokens active for role: ${role}`,
        data: { user, token: accessToken },
      });
  });
}

module.exports = new AuthController();
