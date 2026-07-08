const User = require('../models/User');
const File = require('../models/File');
const Scan = require('../models/Scan');
const Activity = require('../models/Activity');
const mongoose = require('mongoose');

class AnalyticsService {
  /**
   * Retrieves overarching dashboard statistics (Admin-level).
   */
  async getGlobalStats() {
    const totalUsers = await User.countDocuments();
    const totalFiles = await File.countDocuments({ isTrashed: false });
    
    // Calculate total storage used across all active files
    const storageResult = await File.aggregate([
      { $match: { isTrashed: false } },
      { $group: { _id: null, totalBytes: { $sum: '$size' } } }
    ]);
    const storageUsed = storageResult.length > 0 ? storageResult[0].totalBytes : 0;

    // Count recent threats (Critical/High risk)
    const recentThreats = await Scan.countDocuments({
      riskLevel: { $in: ['High', 'Critical'] },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
    });

    return {
      totalUsers,
      totalFiles,
      storageUsed,
      recentThreats,
    };
  }

  /**
   * Retrieves activity trends for charting (e.g., last 30 days).
   */
  async getActivityTrends(days = 30) {
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - days);

    // Group activities by day and action type
    const trends = await Activity.aggregate([
      { $match: { createdAt: { $gte: dateLimit } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            action: "$action"
          },
          count: { $sum: 1 }
        }
      },
      {
        $group: {
          _id: "$_id.date",
          actions: {
            $push: {
              k: "$_id.action",
              v: "$count"
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Format output for easy charting
    return trends.map(day => {
      const formatted = { date: day._id };
      day.actions.forEach(a => {
        formatted[a.k] = a.v;
      });
      return formatted;
    });
  }

  /**
   * Retrieves threat analysis breakdown.
   */
  async getThreatAnalysis() {
    const breakdown = await Scan.aggregate([
      {
        $group: {
          _id: "$riskLevel",
          count: { $sum: 1 }
        }
      }
    ]);

    const formatted = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    breakdown.forEach(b => {
      if (formatted[b._id] !== undefined) formatted[b._id] = b.count;
    });

    return formatted;
  }
}

module.exports = new AnalyticsService();
