const activityService = require('../services/activityService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

class ActivityController {
  /**
   * GET /api/v1/activity/me
   */
  getMyActivity = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const data = await activityService.getUserActivity(userId, page, limit);

    res.status(200).json(new ApiResponse(200, data, 'User activity logs retrieved successfully.'));
  });

  /**
   * GET /api/v1/activity/global (Admin Only)
   */
  getGlobalActivity = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const data = await activityService.getGlobalActivity(page, limit);

    res.status(200).json(new ApiResponse(200, data, 'Global activity logs retrieved successfully.'));
  });
}

module.exports = new ActivityController();
