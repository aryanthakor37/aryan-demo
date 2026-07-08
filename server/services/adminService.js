const User = require('../models/User');
const File = require('../models/File');
const ApiError = require('../utils/ApiError');
const fileService = require('./fileService'); // To reuse secure file deletion logic

class AdminService {
  /**
   * Retrieves paginated list of all users.
   */
  async getAllUsers(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const users = await User.find().select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit);
    const total = await User.countDocuments();
    return { users, totalPages: Math.ceil(total / limit), currentPage: page, totalUsers: total };
  }

  /**
   * Update a user's role or status.
   */
  async updateUserRole(targetUserId, newRole) {
    const validRoles = ['user', 'admin'];
    if (!validRoles.includes(newRole)) {
      throw new ApiError(400, 'Invalid role assignment.');
    }

    const user = await User.findByIdAndUpdate(
      targetUserId,
      { role: newRole },
      { new: true }
    ).select('-password');

    if (!user) throw new ApiError(404, 'User not found.');
    return user;
  }

  /**
   * Update user status (block/unblock).
   */
  async updateUserStatus(targetUserId, newStatus) {
    const validStatuses = ['active', 'blocked'];
    if (!validStatuses.includes(newStatus)) {
      throw new ApiError(400, 'Invalid status assignment.');
    }

    const user = await User.findByIdAndUpdate(
      targetUserId,
      { status: newStatus },
      { new: true }
    ).select('-password');

    if (!user) throw new ApiError(404, 'User not found.');
    return user;
  }

  /**
   * Hard delete a user and all associated data.
   */
  async deleteUser(targetUserId) {
    const user = await User.findById(targetUserId);
    if (!user) throw new ApiError(404, 'User not found.');

    // Delete all files owned by user
    const files = await File.find({ owner: targetUserId });
    for (const file of files) {
      try {
        await fileService.deleteFilePermanently(file._id, targetUserId);
      } catch (err) {
        console.warn(`Admin Warning: Failed to clean up file ${file._id} during user deletion.`);
      }
    }

    // Note: In a fully fleshed out system, you'd also cascade delete Activity, Shares, and Scans.
    await User.findByIdAndDelete(targetUserId);
    return true;
  }

  /**
   * Retrieve all files across the entire platform globally.
   */
  async getGlobalFiles(page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const files = await File.find()
      .populate('owner', 'email name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const total = await File.countDocuments();
    return { files, totalPages: Math.ceil(total / limit), currentPage: page, totalFiles: total };
  }

  /**
   * Admin override to delete a malicious file.
   */
  async deleteGlobalFile(fileId) {
    const file = await File.findById(fileId);
    if (!file) throw new ApiError(404, 'File not found.');
    
    // We pass the actual owner ID to bypass the ownership check inside the fileService
    await fileService.deleteFilePermanently(file._id, file.owner);
    return true;
  }
}

module.exports = new AdminService();
