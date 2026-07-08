const folderService = require('../services/folderService');
const activityService = require('../services/activityService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Controller Layer for Folders.
 * Unifies HTTP responses for directory listings, renames, creations, and recursive unlinks.
 */
class FolderController {
  /**
   * POST /api/v1/folders
   */
  createFolder = asyncHandler(async (req, res) => {
    const { name, parentId } = req.body;
    const ownerId = req.user._id;

    const folder = await folderService.createFolder(name, parentId, ownerId);

    await activityService.logActivity({
      userId: ownerId,
      action: 'OTHER',
      description: `Created custom folder "${name}"`,
      req
    });

    res
      .status(201)
      .json(new ApiResponse(201, folder, 'Directory resource created successfully.'));
  });

  /**
   * GET /api/v1/folders
   */
  listFolders = asyncHandler(async (req, res) => {
    const { parentId } = req.query;
    const ownerId = req.user._id;

    const folders = await folderService.listFolders(ownerId, parentId);

    res
      .status(200)
      .json(new ApiResponse(200, folders, 'Nested directories list fetched successfully.'));
  });

  /**
   * PUT /api/v1/folders/:id
   */
  renameFolder = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name } = req.body;
    const ownerId = req.user._id;

    const updatedFolder = await folderService.renameFolder(id, name, ownerId);

    await activityService.logActivity({
      userId: ownerId,
      action: 'OTHER',
      description: `Renamed custom folder to "${name}"`,
      req
    });

    res
      .status(200)
      .json(new ApiResponse(200, updatedFolder, 'Directory name modified successfully.'));
  });

  /**
   * DELETE /api/v1/folders/:id
   */
  deleteFolder = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user._id;

    // Fetch the folder name before deleting for descriptive log
    const FolderModel = require('../models/Folder');
    const folder = await FolderModel.findOne({ _id: id, owner: ownerId });
    const folderName = folder ? folder.name : 'Unknown Folder';

    await folderService.deleteFolderRecursively(id, ownerId);

    await activityService.logActivity({
      userId: ownerId,
      action: 'OTHER',
      description: `Deleted custom folder "${folderName}" and all nested assets permanently`,
      req
    });

    res
      .status(200)
      .json(new ApiResponse(200, null, 'Directory and all nested assets permanently unlinked.'));
  });
}

module.exports = new FolderController();
