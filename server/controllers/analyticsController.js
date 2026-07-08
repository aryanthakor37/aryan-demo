const analyticsService = require('../services/analyticsService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

class AnalyticsController {
  /**
   * GET /api/v1/analytics/stats
   */
  getGlobalStats = asyncHandler(async (req, res) => {
    const stats = await analyticsService.getGlobalStats();
    res.status(200).json(new ApiResponse(200, stats, 'Global statistics retrieved successfully.'));
  });

  /**
   * GET /api/v1/analytics/trends
   */
  getActivityTrends = asyncHandler(async (req, res) => {
    const days = parseInt(req.query.days) || 30;
    const trends = await analyticsService.getActivityTrends(days);
    res.status(200).json(new ApiResponse(200, trends, 'Activity trends retrieved successfully.'));
  });

  /**
   * GET /api/v1/analytics/threats
   */
  getThreatAnalysis = asyncHandler(async (req, res) => {
    const breakdown = await analyticsService.getThreatAnalysis();
    res.status(200).json(new ApiResponse(200, breakdown, 'Threat analysis breakdown retrieved.'));
  });
}

module.exports = new AnalyticsController();
