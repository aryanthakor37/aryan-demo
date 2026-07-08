const scannerService = require('../services/scannerService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Controller Layer for File Scanning.
 * Unifies HTTP responses for threat analysis and history retrieval.
 */
class ScanController {
  /**
   * POST /api/v1/scan/analyze/:fileId
   */
  triggerScan = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const ownerId = req.user._id;

    const result = await scannerService.analyzeFile(fileId, ownerId);

    res
      .status(201)
      .json(new ApiResponse(201, result, 'File analysis completed successfully.'));
  });

  /**
   * GET /api/v1/scan/history
   */
  getScanHistory = asyncHandler(async (req, res) => {
    const ownerId = req.user._id;

    const history = await scannerService.getScanHistory(ownerId);

    res
      .status(200)
      .json(new ApiResponse(200, history, 'Scan history retrieved successfully.'));
  });

  /**
   * GET /api/v1/scan/:scanId
   */
  getScanDetails = asyncHandler(async (req, res) => {
    const { scanId } = req.params;
    const ownerId = req.user._id;

    const details = await scannerService.getScanDetails(scanId, ownerId);

    res
      .status(200)
      .json(new ApiResponse(200, details, 'Detailed scan metrics retrieved successfully.'));
  });
}

module.exports = new ScanController();
