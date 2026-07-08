const adminService = require('../services/adminService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

class AdminController {
  /**
   * GET /api/v1/admin/users
   */
  getAllUsers = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const data = await adminService.getAllUsers(page, limit);
    res.status(200).json(new ApiResponse(200, data, 'Global users retrieved successfully.'));
  });

  /**
   * PATCH /api/v1/admin/users/:id/role
   */
  updateUserRole = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;
    
    // Prevent self-demotion
    if (req.user._id.toString() === id && role !== 'admin') {
      return res.status(400).json(new ApiResponse(400, null, 'Cannot demote your own admin account.'));
    }

    const updatedUser = await adminService.updateUserRole(id, role);
    res.status(200).json(new ApiResponse(200, updatedUser, 'User role updated successfully.'));
  });

  /**
   * PATCH /api/v1/admin/users/:id/status
   */
  updateUserStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (req.user._id.toString() === id && status === 'blocked') {
      return res.status(400).json(new ApiResponse(400, null, 'Cannot block your own admin account.'));
    }

    const updatedUser = await adminService.updateUserStatus(id, status);
    res.status(200).json(new ApiResponse(200, updatedUser, 'User status updated successfully.'));
  });

  /**
   * DELETE /api/v1/admin/users/:id
   */
  deleteUser = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (req.user._id.toString() === id) {
      return res.status(400).json(new ApiResponse(400, null, 'Cannot delete your own admin account.'));
    }

    await adminService.deleteUser(id);
    res.status(200).json(new ApiResponse(200, null, 'User and associated data deleted permanently.'));
  });

  /**
   * GET /api/v1/admin/files
   */
  getGlobalFiles = asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const data = await adminService.getGlobalFiles(page, limit);
    res.status(200).json(new ApiResponse(200, data, 'Global files retrieved successfully.'));
  });

  /**
   * DELETE /api/v1/admin/files/:id
   */
  deleteGlobalFile = asyncHandler(async (req, res) => {
    const { id } = req.params;
    await adminService.deleteGlobalFile(id);
    res.status(200).json(new ApiResponse(200, null, 'File globally deleted by admin intervention.'));
  });
}

module.exports = new AdminController();
