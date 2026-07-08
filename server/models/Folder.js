const mongoose = require('mongoose');

/**
 * Mongoose Database Folder Schema.
 * Tracks directory layers, nesting hierarchies, and operator ownerships.
 */
const folderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Folder identity is required.'],
      trim: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null, // Null indicates this folder is placed at root namespace tier
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Folder owner coordinates are required.'],
    },
  },
  {
    timestamps: true,
  }
);

// Enforce unique naming keys within the same folder tier level per user
folderSchema.index({ owner: 1, parentId: 1, name: 1 }, { unique: true });

const Folder = mongoose.model('Folder', folderSchema);

module.exports = Folder;
