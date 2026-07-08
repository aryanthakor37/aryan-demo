const User = require('../models/User');
const Activity = require('../models/Activity');
const Scan = require('../models/Scan');

class ExportService {
  /**
   * Helper to convert an array of JSON objects to CSV string.
   */
  _convertToCSV(headers, fields, data) {
    const csvRows = [];
    // 1. Add headers
    csvRows.push(headers.join(','));

    // 2. Add data rows
    for (const row of data) {
      const values = fields.map(field => {
        // Resolve nested fields like 'metadata.ipAddress'
        const val = field.split('.').reduce((acc, part) => acc && acc[part], row);
        const stringVal = val === undefined || val === null ? '' : String(val);
        // Escape quotes
        const cleanVal = stringVal.replace(/"/g, '""');
        return `"${cleanVal}"`;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  /**
   * Generates a CSV report for all system activity (Admin-only).
   */
  async exportActivityLogsCSV() {
    const activities = await Activity.find().populate('userId', 'email').lean();
    
    const headers = ['Timestamp', 'User Email', 'Action', 'Description', 'IP Address', 'Browser', 'OS'];
    const fields = ['createdAt', 'userId.email', 'action', 'description', 'metadata.ipAddress', 'metadata.browser', 'metadata.os'];

    return this._convertToCSV(headers, fields, activities);
  }

  /**
   * Generates a CSV report for system threat vectors (Admin-only).
   */
  async exportThreatsCSV() {
    const threats = await Scan.find().populate('fileId', 'name').lean();

    const headers = ['Scan ID', 'File Name', 'Threat Score', 'Risk Level', 'Duplicate Detected', 'Scanned At'];
    const fields = ['_id', 'fileId.name', 'threatScore', 'riskLevel', 'duplicatesFound', 'createdAt'];

    return this._convertToCSV(headers, fields, threats);
  }

  /**
   * Generates a CSV report for platform users (Admin-only).
   */
  async exportUsersCSV() {
    const users = await User.find().lean();

    const headers = ['User ID', 'Name', 'Email', 'Role', 'Joined At'];
    const fields = ['_id', 'name', 'email', 'role', 'createdAt'];

    return this._convertToCSV(headers, fields, users);
  }
}

module.exports = new ExportService();
