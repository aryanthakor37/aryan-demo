const mongoose = require('mongoose');

/**
 * Mongoose Database File Schema.
 * Tracks file sizes, physical uploads storage paths, metadata, favorite indicators, and trash flags.
 */
const fileSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'File display name is required.'],
      trim: true,
    },
    originalName: {
      type: String,
      required: [true, 'Physical original filename is required.'],
    },
    mimeType: {
      type: String,
      required: [true, 'File content MIME type is required.'],
    },
    size: {
      type: Number,
      required: [true, 'File size allocation is required.'],
    },
    path: {
      type: String,
      required: [true, 'Physical filesystem storage path is required.'],
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null, // Null indicates this file sits at root directory tier
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'File owner operator coordinates are required.'],
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    isTrashed: {
      type: Boolean,
      default: false,
    },
    trashedAt: {
      type: Date,
      default: null,
    },
    encryptionKey: {
      type: String,
      select: false,
    },
    initializationVector: {
      type: String,
      select: false,
    },
    fileHash: {
      type: String,
    },
    threatStatus: {
      type: String,
      enum: ['clean', 'suspicious', 'infected', 'unscanned'],
      default: 'unscanned',
    },
    threatScore: {
      type: Number,
      default: 0,
    },
    cloudPublicId: {
      type: String,
      default: null,
    },
    keyRotations: [
      {
        rotatedAt: { type: Date, default: Date.now },
        rotatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        previousIv: String,
        currentIv: String,
        transactionHash: String,
      }
    ]
  },
  {
    timestamps: true,
  }
);

// Indexes to speed up lookups inside search filters and directories
fileSchema.index({ owner: 1, folderId: 1 });
fileSchema.index({ owner: 1, isTrashed: 1, folderId: 1 });
fileSchema.index({ isTrashed: 1 });
fileSchema.index({ isFavorite: 1 });

const File = mongoose.model('File', fileSchema);

module.exports = File;
