const Folder = require('../models/Folder');
const File = require('../models/File');
const storageService = require('./storageService');
const ApiError = require('../utils/ApiError');

/**
 * Service Layer for Folder directory management.
 * Controls folders creations, updates, listing, and recursive unlinking.
 */
class FolderService {
  /**
   * Helper to verify parent directory coordinates.
   */
  async _verifyParentFolderOwnership(parentId, ownerId) {
    if (!parentId) return;
    const parent = await Folder.findOne({ _id: parentId, owner: ownerId });
    if (!parent) {
      throw new ApiError(404, 'Parent directory coordinates not found.');
    }
  }

  /**
   * Creates a new directory namespace.
   */
  async createFolder(name, parentId, ownerId) {
    const parentIdCoord = parentId || null;
    await this._verifyParentFolderOwnership(parentIdCoord, ownerId);

    // Scan for duplicate naming entries in the same tier level
    const duplicate = await Folder.findOne({
      name: name,
      parentId: parentIdCoord,
      owner: ownerId,
    });

    if (duplicate) {
      throw new ApiError(
        400,
        `Duplicate Exception: A folder named [${name}] already exists in this folder path.`
      );
    }

    const folder = await Folder.create({
      name,
      parentId: parentIdCoord,
      owner: ownerId,
    });

    return folder;
  }

  /**
   * Modifies folder name checking naming collisions.
   */
  async renameFolder(folderId, newName, ownerId) {
    const folder = await Folder.findOne({ _id: folderId, owner: ownerId });
    if (!folder) {
      throw new ApiError(404, 'Folder coordinates not found.');
    }

    const duplicate = await Folder.findOne({
      name: newName,
      parentId: folder.parentId,
      owner: ownerId,
      _id: { $ne: folderId },
    });

    if (duplicate) {
      throw new ApiError(
        400,
        `Duplicate Exception: A sibling folder named [${newName}] already exists.`
      );
    }

    folder.name = newName;
    await folder.save();
    return folder;
  }

  /**
   * Recursively resolves directory chains to erase children nodes.
   */
  async deleteFolderRecursively(folderId, ownerId) {
    const rootFolder = await Folder.findOne({ _id: folderId, owner: ownerId });
    if (!rootFolder) {
      throw new ApiError(404, 'Target folder details not found.');
    }

    // Helper function to resolve subfolder lists recursively
    const getSubfolderIds = async (currentId) => {
      const subfolders = await Folder.find({ parentId: currentId, owner: ownerId });
      let ids = subfolders.map((f) => f._id);
      
      for (const sub of subfolders) {
        const nestedIds = await getSubfolderIds(sub._id);
        ids = ids.concat(nestedIds);
      }
      return ids;
    };

    const subfolderIds = await getSubfolderIds(folderId);
    const allFolderIds = [folderId, ...subfolderIds];

    // Identify files matching folder nodes
    const files = await File.find({ folderId: { $in: allFolderIds }, owner: ownerId });

    // Erase physical disk assets asynchronously
    for (const f of files) {
      await storageService.deleteFile(f.path);
    }

    // Remove DB file logs
    await File.deleteMany({ _id: { $in: files.map((f) => f._id) } });

    // Remove DB folder logs
    await Folder.deleteMany({ _id: { $in: allFolderIds }, owner: ownerId });
  }

  /**
   * Returns folders sitting at specific directory coordinate depths.
   */
  async listFolders(ownerId, parentId = null) {
    const parentIdCoord = parentId === 'null' || parentId === null ? null : parentId;
    
    const folders = await Folder.find({
      owner: ownerId,
      parentId: parentIdCoord,
    }).sort({ name: 1 }); // Alpha sort directories

    return folders;
  }
}

module.exports = new FolderService();
