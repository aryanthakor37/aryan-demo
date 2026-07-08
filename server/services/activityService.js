const Activity = require('../models/Activity');
const ApiError = require('../utils/ApiError');

class ActivityService {
  /**
   * Logs a new activity event.
   */
  async logActivity({ userId, action, description, req }) {
    try {
      let metadata = {};

      if (req) {
        // Extract basic metadata from request
        const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        const userAgent = req.headers['user-agent'] || '';

        // Simple rudimentary parser for user agent (In prod, use useragent library)
        let browser = 'Unknown';
        if (userAgent.includes('Chrome')) browser = 'Chrome';
        else if (userAgent.includes('Firefox')) browser = 'Firefox';
        else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) browser = 'Safari';
        else if (userAgent.includes('Edge')) browser = 'Edge';

        let os = 'Unknown';
        if (userAgent.includes('Win')) os = 'Windows';
        else if (userAgent.includes('Mac')) os = 'MacOS';
        else if (userAgent.includes('Linux')) os = 'Linux';
        else if (userAgent.includes('Android')) os = 'Android';
        else if (userAgent.includes('like Mac')) os = 'iOS';

        metadata = {
          browser,
          os,
          device: os === 'Android' || os === 'iOS' ? 'Mobile' : 'Desktop',
          ipAddress: ipAddress || 'Unknown',
          location: 'Unknown', // Could integrate GeoIP here
        };
      }

      const activity = await Activity.create({
        userId,
        action,
        description,
        metadata,
      });

      return activity;
    } catch (err) {
      console.warn(`ACTIVITY_WARNING: Failed to log activity for user ${userId}. ${err.message}`);
    }
  }

  /**
   * Retrieves paginated activity logs for a specific user.
   */
  async getUserActivity(userId, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const activities = await Activity.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Activity.countDocuments({ userId });

    return {
      activities,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalLogs: total,
    };
  }

  /**
   * Retrieves global activity logs (Admin Only).
   */
  async getGlobalActivity(page = 1, limit = 50) {
    const skip = (page - 1) * limit;

    const activities = await Activity.find()
      .populate('userId', 'email name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Activity.countDocuments();

    return {
      activities,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalLogs: total,
    };
  }
}

module.exports = new ActivityService();
