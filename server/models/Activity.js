const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Activity must be bound to a specific user.'],
    },
    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN', 'LOGOUT', 'UPLOAD', 'DOWNLOAD', 'DELETE', 'RENAME', 'SHARE',
        'PASSWORD_CHANGE', 'ADMIN_ACTION', 'OTHER'
      ],
    },
    description: {
      type: String,
      required: true,
    },
    metadata: {
      browser: { type: String, default: 'Unknown' },
      os: { type: String, default: 'Unknown' },
      device: { type: String, default: 'Unknown' },
      ipAddress: { type: String, default: '0.0.0.0' },
      location: { type: String, default: 'Unknown' }, // E.g., 'City, Country'
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Activity', activitySchema);
