const Settings = require('../models/Settings');
const Session = require('../models/Session');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

class SettingsService {
  /**
   * Fetch or initialize user settings.
   */
  async getSettings(userId) {
    let settings = await Settings.findOne({ userId });
    if (!settings) {
      settings = await Settings.create({ userId });
    }
    return settings;
  }

  /**
   * Update generic user preferences (theme, language, privacy).
   */
  async updatePreferences(userId, updates) {
    const allowedUpdates = ['theme', 'language', 'privacy'];
    const updateData = {};

    Object.keys(updates).forEach((key) => {
      if (allowedUpdates.includes(key)) {
        updateData[key] = updates[key];
      }
    });

    const settings = await Settings.findOneAndUpdate(
      { userId },
      { $set: updateData },
      { new: true, upsert: true }
    );

    return settings;
  }

  /**
   * Securely change user password.
   */
  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId).select('+password');
    if (!user) throw new ApiError(404, 'User not found.');

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      throw new ApiError(401, 'Current password is incorrect.');
    }

    user.password = newPassword;
    await user.save();

    // In a fully locked down system, we might optionally revoke all other active sessions here.
    return true;
  }

  /**
   * Fetch all active sessions for a user.
   */
  async getSessions(userId) {
    return await Session.find({ userId, isActive: true }).sort({ lastActive: -1 });
  }

  /**
   * Revoke a specific session (force logout on a device).
   */
  async revokeSession(userId, sessionId) {
    const session = await Session.findOneAndUpdate(
      { _id: sessionId, userId, isActive: true },
      { isActive: false },
      { new: true }
    );

    if (!session) {
      throw new ApiError(404, 'Active session not found.');
    }
    return true;
  }
}

module.exports = new SettingsService();
