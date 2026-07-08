const Notification = require('../models/Notification');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

class NotificationController {
  /**
   * GET /api/v1/notifications
   */
  getMyNotifications = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const limit = parseInt(req.query.limit) || 20;

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit);

    const unreadCount = await Notification.countDocuments({ userId, isRead: false });

    res.status(200).json(new ApiResponse(200, { notifications, unreadCount }, 'Notifications retrieved.'));
  });

  /**
   * PATCH /api/v1/notifications/read/:id
   */
  markAsRead = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user._id;

    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId },
      { isRead: true },
      { new: true }
    );

    res.status(200).json(new ApiResponse(200, notification, 'Notification marked as read.'));
  });

  /**
   * PATCH /api/v1/notifications/read-all
   */
  markAllAsRead = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    await Notification.updateMany({ userId, isRead: false }, { isRead: true });

    res.status(200).json(new ApiResponse(200, null, 'All notifications marked as read.'));
  });
}

module.exports = new NotificationController();
