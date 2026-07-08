const settingsService = require('../services/settingsService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

class SettingsController {
  /**
   * GET /api/v1/settings
   */
  getSettings = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const settings = await settingsService.getSettings(userId);
    res.status(200).json(new ApiResponse(200, settings, 'User settings retrieved.'));
  });

  /**
   * PATCH /api/v1/settings/preferences
   */
  updatePreferences = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const updates = req.body;
    
    const settings = await settingsService.updatePreferences(userId, updates);
    res.status(200).json(new ApiResponse(200, settings, 'Preferences updated successfully.'));
  });

  /**
   * POST /api/v1/settings/password
   */
  changePassword = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json(new ApiResponse(400, null, 'Both current and new passwords are required.'));
    }

    await settingsService.changePassword(userId, currentPassword, newPassword);
    res.status(200).json(new ApiResponse(200, null, 'Password changed securely.'));
  });

  /**
   * GET /api/v1/settings/sessions
   */
  getSessions = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const sessions = await settingsService.getSessions(userId);
    res.status(200).json(new ApiResponse(200, sessions, 'Active sessions retrieved.'));
  });

  /**
   * DELETE /api/v1/settings/sessions/:sessionId
   */
  revokeSession = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { sessionId } = req.params;

    await settingsService.revokeSession(userId, sessionId);
    res.status(200).json(new ApiResponse(200, null, 'Session revoked successfully. Device logged out.'));
  });
}

module.exports = new SettingsController();
