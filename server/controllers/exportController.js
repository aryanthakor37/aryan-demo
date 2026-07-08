const exportService = require('../services/exportService');
const asyncHandler = require('../utils/asyncHandler');

class ExportController {
  /**
   * GET /api/v1/export/activities
   */
  exportActivities = asyncHandler(async (req, res) => {
    const csvContent = await exportService.exportActivityLogsCSV();
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=activity_report_${Date.now()}.csv`);
    res.status(200).send(csvContent);
  });

  /**
   * GET /api/v1/export/threats
   */
  exportThreats = asyncHandler(async (req, res) => {
    const csvContent = await exportService.exportThreatsCSV();

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=threat_report_${Date.now()}.csv`);
    res.status(200).send(csvContent);
  });

  /**
   * GET /api/v1/export/users
   */
  exportUsers = asyncHandler(async (req, res) => {
    const csvContent = await exportService.exportUsersCSV();

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=user_report_${Date.now()}.csv`);
    res.status(200).send(csvContent);
  });
}

module.exports = new ExportController();
