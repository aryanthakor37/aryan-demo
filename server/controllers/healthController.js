const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');

/**
 * Controller to manage diagnostic checks.
 * Compiles server status, Mongoose pool states, and process uptime logs.
 */
const checkHealth = asyncHandler(async (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  
  // Map Mongoose ready states integers to human-readable statuses
  const connectionStates = {
    0: 'DISCONNECTED',
    1: 'CONNECTED',
    2: 'CONNECTING',
    3: 'DISCONNECTING',
  };

  const healthData = {
    status: 'ACTIVE',
    database: connectionStates[dbStatus] || 'UNKNOWN',
    uptime: `${process.uptime().toFixed(2)}s`,
    timestamp: new Date().toISOString(),
  };

  res
    .status(200)
    .json(new ApiResponse(200, healthData, 'System diagnostics check successful.'));
});

module.exports = {
  checkHealth,
};
