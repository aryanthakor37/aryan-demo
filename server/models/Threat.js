const mongoose = require('mongoose');

const threatSchema = new mongoose.Schema(
  {
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Scan',
      required: [true, 'Threat must be linked to a scan event.'],
    },
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'File',
      required: [true, 'Threat must be linked to a file.'],
    },
    signatureMatch: {
      type: String,
      default: 'None',
    },
    heuristicResult: {
      type: String,
      default: 'Clean',
    },
    aiAnalysis: {
      type: String,
      default: 'No abnormal patterns detected.',
    },
    severity: {
      type: String,
      enum: ['Info', 'Low', 'Medium', 'High', 'Critical'],
      default: 'Info',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Threat', threatSchema);
