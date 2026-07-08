const mongoose = require('mongoose');

const scanSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'File',
      required: [true, 'Scan must be linked to a file.'],
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Scan must be linked to a user.'],
    },
    fileHash: {
      type: String,
      required: [true, 'File hash is required for duplicate detection.'],
    },
    threatScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
      default: 0,
    },
    riskLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      required: true,
      default: 'Low',
    },
    duplicatesFound: {
      type: Number,
      default: 0,
    },
    metadata: {
      size: { type: Number },
      mimeType: { type: String },
      extension: { type: String },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Scan', scanSchema);
